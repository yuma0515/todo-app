"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const DragDropContext = dynamic(
  () => import("@hello-pangea/dnd").then((mod) => mod.DragDropContext),
  { ssr: false }
);
const Droppable = dynamic(
  () => import("@hello-pangea/dnd").then((mod) => mod.Droppable),
  { ssr: false }
);
const Draggable = dynamic(
  () => import("@hello-pangea/dnd").then((mod) => mod.Draggable),
  { ssr: false }
);

type Priority = "high" | "mid" | "low";
type Status = "todo" | "doing" | "review" | "done";

type Todo = {
  id: string;
  title: string;
  priority: Priority;
  status: Status;
  due: string;
  done: boolean;
  isNext: boolean;
  isEditing?: boolean;
  editTitle?: string;
  editPriority?: Priority;
  editStatus?: Status;
  editDue?: string;
};

const STORAGE_KEY = "work_todos_v30"; // キーを更新して古いデータをクリーンにします

const priorityConfig: Record<Priority, { label: string; color: string; bg: string; emoji: string }> = {
  high: { label: "急ぎ", color: "text-white", bg: "bg-rose-500", emoji: "🔥" },
  mid: { label: "ふつう", color: "text-white", bg: "bg-amber-500", emoji: "⚡" },
  low: { label: "ゆっくり", color: "text-white", bg: "bg-emerald-500", emoji: "🌱" },
};

const statusConfig: Record<Status, { label: string; color: string; bg: string }> = {
  todo: { label: "未着手", color: "text-zinc-500", bg: "bg-zinc-100" },
  doing: { label: "実行中", color: "text-white", bg: "bg-sky-500" },
  review: { label: "確認待ち", color: "text-white", bg: "bg-indigo-500" },
  done: { label: "完了", color: "text-zinc-400", bg: "bg-zinc-50" },
};

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("mid");
  const [status, setStatus] = useState<Status>("todo");
  const [due, setDue] = useState("");
  const [todos, setTodos] = useState<Todo[]>([]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setTodos(JSON.parse(raw));
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) {
      const cleaned = todos.map(({ isEditing, editTitle, editPriority, editStatus, editDue, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
  }, [todos, mounted]);

  const onDragEnd = (result: any) => {
    const { source, destination } = result;
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    setTodos((prev) => {
      // 1. 全データから「今動かした要素」を完全に特定して分離する
      const movingId = result.draggableId;
      const targetTask = prev.find(t => t.id === movingId);
      if (!targetTask) return prev;

      // 2. 動かした要素以外のリストを作る
      const otherTasks = prev.filter(t => t.id !== movingId);

      // 3. Focus用とPool用のリストに分ける（完了以外）
      const focus = otherTasks.filter(t => t.isNext && t.status !== "done");
      const pool = otherTasks.filter(t => !t.isNext && t.status !== "done");
      const done = otherTasks.filter(t => t.status === "done");

      // 4. 動かした要素の属性を更新
      const updatedTask = { ...targetTask, isNext: destination.droppableId === "focus" };

      // 5. 指定された位置に挿入
      if (destination.droppableId === "focus") {
        focus.splice(destination.index, 0, updatedTask);
      } else {
        pool.splice(destination.index, 0, updatedTask);
      }

      // 6. 最後にすべてを合体させる
      return [...focus, ...pool, ...done];
    });
  };

  const addTodo = () => {
    if (!title.trim()) return;
    const newTodo: Todo = { 
      id: crypto.randomUUID(), // ブラウザ標準のより強力なID生成
      title: title.trim(), 
      priority, 
      status, 
      due, 
      done: status === "done", 
      isNext: false 
    };
    setTodos(prev => [newTodo, ...prev]);
    setTitle("");
    setDue("");
    setStatus("todo");
  };

  const updateTodo = (id: string, patch: Partial<Todo>) => {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
  };

  const saveEdit = (id: string) => {
    setTodos(prev => prev.map(t => {
      if (t.id === id) {
        const newStatus = t.editStatus ?? t.status;
        return { 
          ...t, 
          title: t.editTitle ?? t.title, 
          priority: t.editPriority ?? t.priority, 
          status: newStatus, 
          due: t.editDue ?? t.due, 
          done: newStatus === "done", 
          isEditing: false 
        };
      }
      return t;
    }));
  };

  if (!mounted) return null;

  const focusTasks = todos.filter(t => t.isNext && t.status !== "done");
  const poolTasks = todos.filter(t => !t.isNext && t.status !== "done");

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-zinc-900 p-4 sm:p-8 font-sans">
      <div className="mx-auto max-w-xl">
        <DragDropContext onDragEnd={onDragEnd}>
          
          {/* FOCUS SECTION */}
          <section className="mb-10">
            <div className="flex items-center gap-2 mb-6 px-2">
              <span className="text-2xl animate-bounce">🎯</span>
              <h2 className="text-lg font-black tracking-tight text-zinc-800 uppercase italic">Current Focus</h2>
            </div>
            
            <Droppable droppableId="focus">
              {(provided, snapshot) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className={`min-h-[160px] rounded-[2.5rem] p-6 transition-all border-4 ${
                    snapshot.isDraggingOver 
                      ? "border-indigo-400 bg-indigo-50/50 scale-[1.02]" 
                      : "border-zinc-900 bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
                  }`}
                >
                  {focusTasks.map((t, index) => (
                    <TaskCard key={t.id} t={t} index={index} updateTodo={updateTodo} saveEdit={saveEdit} isFocus />
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </section>

          {/* ADD TASK */}
          <div className="my-10 bg-white border border-zinc-200 rounded-3xl p-5 shadow-sm">
            <input 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              onKeyDown={(e) => e.key === "Enter" && addTodo()} 
              placeholder="ミッションを入力..." 
              className="w-full bg-transparent outline-none font-bold text-lg mb-4" 
            />
            <div className="flex flex-wrap items-center gap-2">
               <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="text-[10px] bg-zinc-100 rounded-full px-3 py-2 outline-none font-bold cursor-pointer">
                  <option value="todo">💤 未着手</option>
                  <option value="doing">🚀 実行中</option>
                  <option value="review">🧐 確認待ち</option>
               </select>
               <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className="text-[10px] bg-zinc-100 rounded-full px-3 py-2 outline-none font-bold cursor-pointer">
                  <option value="high">🔥 急ぎ</option>
                  <option value="mid">⚡ ふつう</option>
                  <option value="low">🌱 ゆっくり</option>
               </select>
               <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="text-[10px] bg-zinc-100 rounded-full px-3 py-1.5 outline-none font-bold cursor-pointer" />
               <button onClick={addTodo} className="ml-auto bg-zinc-900 text-white px-5 py-2 rounded-2xl text-xs font-black active:scale-95 transition-all">追加</button>
            </div>
          </div>

          {/* POOL SECTION */}
          <h2 className="text-xs font-black tracking-widest text-zinc-400 uppercase mb-4 px-2">Mission Pool</h2>
          <Droppable droppableId="pool">
            {(provided) => (
              <ul {...provided.droppableProps} ref={provided.innerRef} className="min-h-[150px] space-y-3 pb-20">
                {poolTasks.map((t, index) => (
                  <TaskCard key={t.id} t={t} index={index} updateTodo={updateTodo} saveEdit={saveEdit} />
                ))}
                {provided.placeholder}
              </ul>
            )}
          </Droppable>
        </DragDropContext>
      </div>
    </div>
  );
}

function TaskCard({ t, index, updateTodo, saveEdit, isFocus }: any) {
  const isOverdue = t.due && new Date(t.due) < new Date(new Date().setHours(0,0,0,0)) && t.status !== 'done';

  return (
    <Draggable draggableId={t.id} index={index} isDragDisabled={t.isEditing}>
      {(provided, snapshot) => (
        <li
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`bg-white transition-shadow list-none mb-3 ${
            snapshot.isDragging ? "rotate-1 z-50 scale-105 shadow-2xl" : ""
          } ${
            isFocus 
              ? "rounded-[1.5rem] border-3 border-zinc-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-5" 
              : "rounded-2xl border border-zinc-200 p-4 shadow-sm"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              {t.isEditing ? (
                <div className="space-y-3">
                  <input
                    value={t.editTitle ?? t.title}
                    onChange={(e) => updateTodo(t.id, { editTitle: e.target.value })}
                    className="w-full bg-zinc-50 rounded-xl px-3 py-1 outline-none font-bold text-sm border border-zinc-200"
                    autoFocus
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={t.editStatus ?? t.status} onChange={(e) => updateTodo(t.id, { editStatus: e.target.value as Status })} className="text-[10px] font-bold border rounded-lg px-2 py-1 bg-white">
                      <option value="todo">未着手</option><option value="doing">実行中</option><option value="review">確認待ち</option><option value="done">完了</option>
                    </select>
                    <input type="date" value={t.editDue ?? t.due} onChange={(e) => updateTodo(t.id, { editDue: e.target.value })} className="text-[10px] font-bold border rounded-lg px-2 py-1" />
                    <button onClick={() => saveEdit(t.id)} className="ml-auto text-[10px] font-black bg-zinc-900 text-white px-4 py-1.5 rounded-lg">保存</button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className={`font-black leading-tight truncate ${isFocus ? "text-xl text-zinc-900" : "text-sm text-zinc-800"}`}>{t.title}</div>
                    <button onClick={() => updateTodo(t.id, { isEditing: true, editTitle: t.title, editPriority: t.priority, editStatus: t.status, editDue: t.due })} className="text-zinc-300 hover:text-zinc-600 p-1">✎</button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md ${statusConfig[t.status as Status].bg} ${statusConfig[t.status as Status].color}`}>
                      {statusConfig[t.status as Status].label}
                    </span>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md ${priorityConfig[t.priority as Priority].bg} ${priorityConfig[t.priority as Priority].color}`}>
                      {priorityConfig[t.priority as Priority].emoji} {priorityConfig[t.priority as Priority].label}
                    </span>
                    {t.due && (
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${isOverdue ? 'bg-rose-50 border-rose-200 text-rose-600 font-black' : 'bg-white border-zinc-100 text-zinc-400'}`}>
                        📅 {t.due}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
            {!t.isEditing && (
              <button 
                onClick={() => updateTodo(t.id, { status: "done", done: true })} 
                className={`w-10 h-10 flex-shrink-0 rounded-full border-2 border-zinc-900 bg-white hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center font-black ${isFocus ? "shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" : "shadow-sm"}`}
              >
                ✓
              </button>
            )}
          </div>
        </li>
      )}
    </Draggable>
  );
}