import { useState } from "react";
import { Button, EmptyState, Textarea } from "./ui.jsx";
import { formatDateTime, initials } from "../utils/formatters.js";

export function CommentThread({ comments = [], currentUser, canComment, isLeader, onCreate, onUpdate, onDelete, busy }) {
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const submit = async (event) => {
    event.preventDefault();
    if (!content.trim()) return;
    await onCreate({ content: content.trim(), ...(replyTo ? { replyTo: replyTo._id } : {}) });
    setContent(""); setReplyTo(null);
  };

  return (
    <div className="space-y-4">
      {canComment && <form className="surface p-4" onSubmit={submit}>{replyTo && <div className="mb-2 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700"><span>Replying to {replyTo.author?.name || "comment"}</span><button type="button" onClick={() => setReplyTo(null)}>Cancel</button></div>}<Textarea placeholder="Add a comment…" maxLength={500} value={content} onChange={(e) => setContent(e.target.value)} required /><div className="mt-2 flex justify-end"><Button size="sm" type="submit" disabled={busy || !content.trim()}>Post comment</Button></div></form>}
      {!comments.length ? <EmptyState title="No comments yet" description="Start the discussion for this task." /> : <div className="space-y-3">{comments.map((comment) => { const isAuthor = comment.author?._id?.toString() === currentUser?._id?.toString(); return <article key={comment._id} className={`surface p-4 ${comment.replyTo ? "ml-5 border-l-4 border-l-indigo-200 sm:ml-10" : ""}`}><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-black text-slate-600">{initials(comment.author?.name)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold">{comment.author?.name || "Deleted user"}</p><span className="text-xs text-slate-400">{formatDateTime(comment.createdAt)}{comment.isEdited ? " · edited" : ""}</span></div>{editing?._id === comment._id ? <form className="mt-2" onSubmit={async (event) => { event.preventDefault(); await onUpdate(comment._id, editing.content); setEditing(null); }}><Textarea maxLength={2000} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} /><div className="mt-2 flex gap-2"><Button size="sm" type="submit">Save</Button><Button size="sm" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div></form> : <p className={`mt-2 whitespace-pre-wrap text-sm leading-6 ${comment.isDeleted ? "italic text-slate-400" : "text-slate-700"}`}>{comment.isDeleted ? "Comment deleted" : comment.content}</p>} {!comment.isDeleted && <div className="mt-3 flex gap-1">{canComment && <Button size="sm" variant="ghost" onClick={() => setReplyTo(comment)}>Reply</Button>}{isAuthor && <Button size="sm" variant="ghost" onClick={() => setEditing({ _id: comment._id, content: comment.content })}>Edit</Button>}{(isAuthor || isLeader) && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => onDelete(comment._id)}>Delete</Button>}</div>}</div></div></article>; })}</div>}
    </div>
  );
}
