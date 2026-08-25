import { Link } from "react-router-dom";
import { Card } from "../components/ui.jsx";

export default function NotFoundPage() {
  return <div className="grid min-h-screen place-items-center p-6"><Card className="max-w-lg p-8 text-center"><p className="text-xs font-black uppercase tracking-[0.25em] text-brand-600">404</p><h1 className="mt-3 text-3xl font-black">Page not found</h1><p className="mt-3 text-sm leading-6 text-slate-500">The requested workspace page does not exist or the link is no longer active.</p><Link className="mt-6 inline-flex rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-bold text-white" to="/workspaces">Return to workspaces</Link></Card></div>;
}
