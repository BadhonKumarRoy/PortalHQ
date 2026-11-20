// src/pages/client/notifications/MyNotifications.jsx
// Client Portal - Personal Alerts & Notifications Center
// View approval requests, ticket updates, deliverable alerts, and announcements.

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Clock,
  CheckCheck,
  Search,
  AlertCircle,
  FileText,
  LifeBuoy,
  Megaphone,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../../../api/communication';
import PageHeader from '../../../components/ui/PageHeader';
import Card from '../../../components/ui/Card';
import StatCard from '../../../components/ui/StatCard';
import Button from '../../../components/ui/Button';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';
import toast from 'react-hot-toast';

const FILTER_TABS = ['All', 'Unread', 'Read'];

export default function ClientNotifications() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getNotifications();
      const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setNotifications(data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
      toast.error('Failed to load your notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Mark single notification as read
  const handleMarkRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      toast.success('Marked as read.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to update notification.');
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success('All notifications marked as read.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to mark all as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  // Derive target link if notification matches known patterns
  const handleNotificationClick = (item) => {
    if (!item.is_read) {
      handleMarkRead(item.id);
    }
    const t = (item.title || '').toLowerCase();
    if (t.includes('approval') || t.includes('deliverable')) {
      navigate('/client/approvals');
    } else if (t.includes('ticket')) {
      navigate('/client/tickets');
    } else if (t.includes('announcement')) {
      navigate('/client/announcements');
    } else if (t.includes('meeting')) {
      navigate('/client/meetings');
    } else if (t.includes('document')) {
      navigate('/client/documents');
    }
  };

  // Notification type icon
  const getNotificationIcon = (title = '') => {
    const t = title.toLowerCase();
    if (t.includes('approval') || t.includes('sign-off')) {
      return <ShieldCheck className="text-purple-600" size={18} />;
    }
    if (t.includes('ticket')) {
      return <LifeBuoy className="text-amber-600" size={18} />;
    }
    if (t.includes('document') || t.includes('deliverable')) {
      return <FileText className="text-blue-600" size={18} />;
    }
    if (t.includes('announcement')) {
      return <Megaphone className="text-teal-600" size={18} />;
    }
    return <Bell className="text-slate-600" size={18} />;
  };

  // Computed counts
  const totalCount = notifications.length;
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const readCount = totalCount - unreadCount;

  // Filtered list
  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (activeTab === 'Unread' && item.is_read) return false;
      if (activeTab === 'Read' && !item.is_read) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = (item.title || '').toLowerCase().includes(q);
        const msgMatch = (item.message || '').toLowerCase().includes(q);
        if (!titleMatch && !msgMatch) return false;
      }
      return true;
    });
  }, [notifications, activeTab, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Notifications & Alerts"
        subtitle="Stay updated on deliverables, support tickets, and company announcements"
        action={
          unreadCount > 0 && (
            <Button
              variant="secondary"
              icon={CheckCheck}
              onClick={handleMarkAllRead}
              loading={markingAll}
            >
              Mark All as Read
            </Button>
          )
        }
      />

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Alerts"
          value={totalCount}
          icon={Bell}
          color="navy"
          subtitle="All received notifications"
        />
        <StatCard
          title="Unread"
          value={unreadCount}
          icon={Clock}
          color={unreadCount > 0 ? 'amber' : 'slate'}
          subtitle="Pending your attention"
        />
        <StatCard
          title="Completed"
          value={readCount}
          icon={CheckCircle2}
          color="teal"
          subtitle="Read & archived"
        />
      </div>

      {/* Main Card */}
      <Card>
        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-100 pb-4">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {FILTER_TABS.map((tab) => {
              const count =
                tab === 'All'
                  ? totalCount
                  : tab === 'Unread'
                  ? unreadCount
                  : readCount;
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    isActive
                      ? 'bg-[#121358] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#121358]/20 focus:border-[#121358]"
            />
          </div>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 size={24} />
            </div>
            <p className="text-sm font-semibold text-slate-700">All caught up!</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {searchQuery.trim()
                ? `No notifications found matching "${searchQuery}".`
                : 'You have no notifications in this view.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-4 rounded-xl transition-all cursor-pointer flex items-start justify-between gap-4 group ${
                  item.is_read
                    ? 'hover:bg-slate-50/80 bg-white'
                    : 'bg-teal-50/40 hover:bg-teal-50/70 border border-teal-100/60 shadow-xs'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Icon */}
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.is_read
                        ? 'bg-slate-100'
                        : 'bg-white shadow-xs border border-teal-200'
                    }`}
                  >
                    {getNotificationIcon(item.title)}
                  </div>

                  {/* Text */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4
                        className={`text-sm ${
                          item.is_read
                            ? 'font-medium text-slate-800'
                            : 'font-bold text-slate-900'
                        }`}
                      >
                        {item.title}
                      </h4>
                      {!item.is_read && (
                        <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.message}
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5">
                      <Clock size={11} />
                      <span>
                        {new Date(item.created_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-center">
                  {!item.is_read && (
                    <button
                      onClick={(e) => handleMarkRead(item.id, e)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-teal-700 bg-teal-100/70 hover:bg-teal-200/80 rounded-lg transition-colors cursor-pointer"
                      title="Mark as read"
                    >
                      Mark Read
                    </button>
                  )}
                  <div className="p-1.5 text-slate-400 group-hover:text-slate-600 transition-colors">
                    <ArrowRight size={14} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

