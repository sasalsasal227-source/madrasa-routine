import React from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { Button } from './ui/button';
import { 
  LayoutDashboard, 
  Users, 
  School, 
  LogOut, 
  Bell, 
  ClipboardCheck,
  Settings,
  Menu,
  X,
  FileText,
  BrainCircuit,
  CheckCircle2,
  AlertCircle,
  Info,
  Trash2
} from 'lucide-react';
import { 
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './ui/popover';
import { Badge } from './ui/badge';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

interface LayoutProps {
  children: React.ReactNode;
  role: 'admin' | 'teacher' | 'student';
}

export default function DashboardLayout({ children, role }: LayoutProps) {
  const { profile } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'error': return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'warning': return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const NotificationBell = () => (
    <Popover>
      <PopoverTrigger render={
        <Button variant="ghost" size="icon" className="relative h-10 w-10">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      } />
      <PopoverContent className="w-80 p-0 mr-4 mt-2" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-bold text-sm">Notifications</h3>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs h-8" onClick={() => markAllAsRead()}>
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[400px] overflow-auto">
          {notifications.length > 0 ? (
            notifications.map((notif) => (
              <div 
                key={notif.id} 
                className={cn(
                  "p-4 border-b last:border-0 hover:bg-slate-50 transition-colors cursor-pointer",
                  !notif.read && "bg-blue-50/50"
                )}
                onClick={() => {
                  markAsRead(notif.id);
                  if (notif.link) navigate(notif.link);
                }}
              >
                <div className="flex gap-3 relative group">
                  <div className="mt-0.5">{getNotifIcon(notif.type)}</div>
                  <div 
                    className="flex-1 space-y-1"
                    onClick={() => {
                      markAsRead(notif.id);
                      if (notif.link) navigate(notif.link);
                    }}
                  >
                    <p className={cn("text-xs font-bold leading-tight", !notif.read ? "text-slate-900" : "text-slate-500")}>
                      {notif.title}
                    </p>
                    <p className="text-xs text-muted-foreground leading-normal">
                      {notif.message}
                    </p>
                    <p className="text-[10px] text-muted-foreground pt-1 italic">
                      {format(new Date(notif.createdAt), 'PPp')}
                    </p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity absolute top-0 right-0 text-muted-foreground hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(notif.id);
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-sm text-muted-foreground italic">
              No notifications yet
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );

  const adminNav = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Classes', href: '/admin/classes', icon: School },
    { name: 'Teachers', href: '/admin/teachers', icon: Users },
  ];

  const teacherNav = [
    { name: 'Dashboard', href: '/teacher', icon: LayoutDashboard },
    { name: 'Evaluation', href: '/teacher/evaluate', icon: ClipboardCheck },
    { name: 'Students', href: '/teacher/students', icon: Users },
    { name: 'Routine', href: '/teacher/routine', icon: Settings },
    { name: 'Announcements', href: '/teacher/announcements', icon: Bell },
    { name: 'Reports', href: '/teacher/reports', icon: FileText },
    { name: 'Quiz', href: '/teacher/quiz', icon: BrainCircuit },
  ];

  const studentNav = [
    { name: 'My Progress', href: '/student', icon: LayoutDashboard },
    { name: 'Daily Evaluation', href: '/student/evaluate', icon: ClipboardCheck },
    { name: 'Announcements', href: '/student/announcements', icon: Bell },
    { name: 'Reports', href: '/student/reports', icon: FileText },
    { name: 'Quiz', href: '/student/quiz', icon: BrainCircuit },
  ];

  const navItems = role === 'admin' ? adminNav : role === 'teacher' ? teacherNav : studentNav;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-primary text-primary-foreground transform transition-transform duration-200 ease-in-out md:relative md:translate-x-0",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-full flex flex-col py-10 px-5">
          <div className="mb-10 flex items-center justify-between pb-4">
            <Link to="/" className="flex items-center gap-2 font-bold text-2xl tracking-tight">
              <span>ISM Madrasa</span>
            </Link>
            <Button variant="ghost" size="icon" className="md:hidden text-primary-foreground" onClick={() => setIsMobileMenuOpen(false)}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <nav className="flex-1 space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-sm text-sm transition-all duration-200",
                  location.pathname === item.href 
                    ? "bg-primary-foreground/15 font-semibold" 
                    : "opacity-70 hover:opacity-100 hover:bg-primary-foreground/10"
                )}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            ))}
          </nav>

          <div className="mt-auto pt-6 border-t border-primary-foreground/20 space-y-4">
            <div className="flex items-center gap-3 px-2">
              <div className="h-10 w-10 rounded-full bg-white border-2 border-white overflow-hidden flex items-center justify-center text-primary font-bold">
                {profile?.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{profile?.name}</p>
                <p className="text-xs opacity-70 truncate capitalize">{profile?.role}</p>
              </div>
            </div>
            <Button variant="ghost" className="w-full justify-start gap-3 text-primary-foreground hover:bg-primary-foreground/10" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
            <div className="text-[10px] opacity-50 px-2">
              Term: Autumn 2024<br />System v2.4
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <Link to="/" className="font-bold text-lg text-primary">
              ISM Madrasa
            </Link>
          </div>
          <div className="hidden md:block">
            {/* Desktop breadcrumb or search placeholder if needed */}
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setIsMobileMenuOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </header>

        <div className="flex-1 p-6 md:p-10 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
