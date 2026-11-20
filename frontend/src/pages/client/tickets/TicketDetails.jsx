// src/pages/client/tickets/TicketDetails.jsx
// Client Portal - Support Ticket Details & Discussion Thread
// Allows the client to view conversation updates and reply directly to agency staff.

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getTicket, getTicketComments, addComment } from '../../../api/tickets';
import { useAuth } from '../../../context/AuthContext';

import PageHeader from '../../../components/ui/PageHeader';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';
import toast from 'react-hot-toast';

import {
  ArrowLeft,
  Calendar,
  FolderOpen,
  Send,
  User,
  MessageSquare,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export default function ClientTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [sending, setSending] = useState(false);

  const commentsEndRef = useRef(null);

  const scrollToBottom = (behavior = 'smooth') => {
    commentsEndRef.current?.scrollIntoView({ behavior, block: 'nearest' });
  };

  const fetchTicketData = useCallback(async () => {
    try {
      const [ticketRes, commentRes] = await Promise.allSettled([
        getTicket(id),
        getTicketComments(id),
      ]);

      if (ticketRes.status === 'fulfilled') {
        setTicket(ticketRes.value.data);
      }

      if (commentRes.status === 'fulfilled') {
        const cData = Array.isArray(commentRes.value.data)
          ? commentRes.value.data
          : commentRes.value.data?.results || [];
        setComments(cData);
      } else if (ticketRes.status === 'fulfilled' && ticketRes.value.data.comments) {
        setComments(ticketRes.value.data.comments);
      }
    } catch (err) {
      console.error('Failed to load ticket details:', err);
      toast.error('Failed to load support ticket.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTicketData();
  }, [fetchTicketData]);

  // Silent real-time background sync for ticket discussion
  useEffect(() => {
    if (!id) return;

    const pollComments = async () => {
      try {
        const res = await getTicketComments(id);
        const incoming = Array.isArray(res.data) ? res.data : res.data?.results || [];
        setComments((prev) => {
          if (
            incoming.length !== prev.length ||
            (incoming.length > 0 && incoming[incoming.length - 1]?.id !== prev[prev.length - 1]?.id)
          ) {
            return incoming;
          }
          return prev;
        });
      } catch (e) {
        // Silent poll error handling
      }
    };

    const interval = setInterval(pollComments, 3500); // Poll every 3.5 seconds
    return () => clearInterval(interval);
  }, [id]);

  // Scroll to bottom when comments change
  useEffect(() => {
    if (comments.length > 0) {
      scrollToBottom();
    }
  }, [comments.length]);

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const messageText = newComment.trim();
    setSending(true);
    try {
      const res = await addComment(id, messageText);
      setNewComment('');
      toast.success('Reply posted!');

      if (res?.data && res.data.id) {
        setComments((prev) => {
          if (!prev.some((c) => c.id === res.data.id)) {
            return [...prev, res.data];
          }
          return prev;
        });
      } else {
        const refreshed = await getTicketComments(id);
        setComments(Array.isArray(refreshed.data) ? refreshed.data : refreshed.data?.results || []);
      }
      setTimeout(() => scrollToBottom(), 100);
    } catch (err) {
      console.error('Error adding comment:', err);
      toast.error('Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
        <h2 className="text-lg font-bold text-slate-800">Ticket Not Found</h2>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          This support request does not exist or you do not have permission to view it.
        </p>
        <Button variant="primary" onClick={() => navigate('/client/tickets')}>
          Back to Support Tickets
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top back navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/client/tickets')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
        >
          <ArrowLeft size={14} /> Back to Support Tickets
        </button>

        <span className="text-xs font-mono font-semibold text-slate-400">
          Ticket #{ticket.id}
        </span>
      </div>

      {/* Ticket Header & Description */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <Badge status={ticket.status} />
              <span
                className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                  ticket.priority === 'CRITICAL'
                    ? 'bg-red-100 text-red-700'
                    : ticket.priority === 'HIGH'
                    ? 'bg-orange-100 text-orange-700'
                    : ticket.priority === 'LOW'
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-yellow-100 text-yellow-800'
                }`}
              >
                {ticket.priority} Priority
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">{ticket.title}</h1>
          </div>

          <div className="flex flex-col gap-1 text-xs text-slate-400 shrink-0">
            <span className="inline-flex items-center gap-1">
              <Calendar size={13} /> {new Date(ticket.created_at).toLocaleString()}
            </span>
            {ticket.project_title && (
              <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                <FolderOpen size={13} /> {ticket.project_title}
              </span>
            )}
          </div>
        </div>

        {/* Initial Ticket Inquiry */}
        <div className="pt-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">
            Inquiry Description
          </h3>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
            {ticket.description}
          </p>
        </div>
      </Card>

      {/* Conversation Thread */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
              <MessageSquare size={16} className="text-blue-600" /> Discussion & Updates ({comments.length})
            </h2>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/60 text-[11px] font-medium text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Live Updates</span>
            </div>
          </div>

          {ticket.assigned_to_name && (
            <span className="text-xs text-slate-500">
              Assigned Specialist:{' '}
              <strong className="text-slate-800">{ticket.assigned_to_name}</strong>
            </span>
          )}
        </div>

        {comments.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400 italic">
            No responses yet. An engineer will reply shortly.
          </div>
        ) : (
          <div className="space-y-4 mb-6 max-h-[500px] overflow-y-auto pr-2 scroll-smooth">
            {comments.map((comment) => {
              const isMe = comment.author === user?.id;

              return (
                <div
                  key={comment.id}
                  className={`flex flex-col ${
                    isMe ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 text-xs text-slate-400">
                    <span className="font-semibold text-slate-700">
                      {isMe ? 'You' : comment.author_name || 'Support Staff'}
                    </span>
                    <span>•</span>
                    <span>{new Date(comment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>

                  <div
                    className={`max-w-xl p-3.5 rounded-2xl text-xs sm:text-sm whitespace-pre-wrap leading-relaxed shadow-sm ${
                      isMe
                        ? 'bg-[#121358] text-white rounded-tr-none'
                        : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200/60'
                    }`}
                  >
                    {comment.content}
                  </div>
                </div>
              );
            })}
            <div ref={commentsEndRef} />
          </div>
        )}

        {/* Reply Box */}
        <form onSubmit={handleSendComment} className="pt-4 border-t border-slate-100">
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-2">
            Write a Reply
          </label>
          <div className="flex gap-2">
            <textarea
              rows={2}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Type your message or update..."
              className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white transition resize-none"
            />
            <Button
              type="submit"
              variant="primary"
              icon={Send}
              loading={sending}
              disabled={!newComment.trim()}
              className="!bg-[#121358] hover:!bg-[#2F578A] shrink-0 self-end px-4"
            >
              Send
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
