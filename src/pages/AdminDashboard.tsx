import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { supabase, isValidUsername, usernameToEmail } from '../lib/supabase';
import DashboardLayout from '../components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { Plus, Trash2, Users, School, UserCheck } from 'lucide-react';

// --- Overview Component ---
function AdminOverview() {
  const [stats, setStats] = useState({ classes: 0, teachers: 0, students: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      const { count: classesCount } = await supabase.from('classes').select('*', { count: 'exact', head: true });
      const { count: teachersCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'teacher');
      const { count: studentsCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student');
      
      setStats({
        classes: classesCount || 0,
        teachers: teachersCount || 0,
        students: studentsCount || 0
      });
    };

    fetchStats();

    const channel = supabase
      .channel('admin-overview-stats')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, fetchStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fetchStats)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Admin Overview</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-sm bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Total Classes</CardTitle>
            <div className="p-2 bg-blue-50 rounded-lg">
              <School className="h-5 w-5 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.classes}</div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Total Teachers</CardTitle>
            <div className="p-2 bg-indigo-50 rounded-lg">
              <UserCheck className="h-5 w-5 text-indigo-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.teachers}</div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Total Students</CardTitle>
            <div className="p-2 bg-emerald-50 rounded-lg">
              <Users className="h-5 w-5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.students}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// --- Classes Management ---
function AdminClasses() {
  const [classes, setClasses] = useState<any[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchClasses = async () => {
      const { data } = await supabase.from('classes').select('*');
      setClasses(data || []);
    };

    fetchClasses();

    const channel = supabase
      .channel('admin-classes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, fetchClasses)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleAddClass = async () => {
    if (!newClassName) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('classes').insert({ name: newClassName });
      if (error) throw error;
      setNewClassName('');
      toast.success('Class added successfully');
    } catch (error) {
      toast.error('Failed to add class');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClass = async (id: string) => {
    const toastId = toast.info('Deleting class...');
    try {
      const { error } = await supabase.from('classes').delete().eq('id', id);
      if (error) throw error;
      toast.dismiss(toastId);
      toast.success('Class deleted');
    } catch (error) {
      toast.dismiss(toastId);
      console.error(error);
      toast.error('Failed to delete class');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-primary tracking-tight">Manage Classes</h1>
        <Dialog>
          <DialogTrigger render={<Button className="gap-2"><Plus className="h-4 w-4" /> Add Class</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Class</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Class Name</Label>
                <Input value={newClassName} onChange={e => setNewClassName(e.target.value)} placeholder="e.g. Grade 1" />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleAddClass} disabled={loading}>Add Class</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Class Name</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {classes.map(c => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteClass(c.id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// --- Teachers Management ---
function AdminTeachers() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', username: '', password: '', classId: '' });

  const fetchTeahcers = async () => {
    const { data } = await supabase.from('profiles').select('*').eq('role', 'teacher');
    setTeachers(data || []);
  };

  const fetchClasses = async () => {
    const { data } = await supabase.from('classes').select('*');
    setClasses(data || []);
  };

  useEffect(() => {
    fetchTeahcers();
    fetchClasses();

    const channel = supabase
      .channel('admin-teachers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: 'role=eq.teacher' }, fetchTeahcers)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, fetchClasses)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleAddTeacher = async () => {
    if (!formData.name || !formData.username || !formData.password || !formData.classId) {
      toast.error('Please fill all fields');
      return;
    }
    if (!isValidUsername(formData.username)) {
      toast.error('Invalid username. Use only letters, numbers, and dots.');
      return;
    }
    setLoading(true);
    try {
      const email = usernameToEmail(formData.username);
      
      // Note: In Supabase, usually you'd invite teachers or use a service role to create users.
      // Here we will use the standard signUp. If the admin is logged in, they might be logged out depending on config.
      // Alternatively, we can use a separate supabase client for "admin" tasks if service role is available.
      // For this migration, we'll assume a simplified flow where the admin creates the profile record
      // and the teacher would sign up themselves, OR we use the signUp method.
      
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            role: 'teacher'
          }
        }
      });

      if (signUpError) throw signUpError;
      if (!data.user) throw new Error('Failed to create user');

      // Create Profile record
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        name: formData.name,
        username: formData.username,
        role: 'teacher',
        class_id: formData.classId
      });

      if (profileError) throw profileError;

      // Update Class with teacherId
      await supabase.from('classes').update({ teacher_id: data.user.id }).eq('id', formData.classId);

      setFormData({ name: '', username: '', password: '', classId: '' });
      toast.success('Teacher added successfully');
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Failed to add teacher');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTeacher = async (id: string, classId?: string) => {
    const toastId = toast.info('Deleting teacher...');
    try {
      // Profiles has cascade delete from auth.users, but we can't easily delete auth users from client.
      // Usually users are just "deleted" by removing their profile or disabling them.
      const { error } = await supabase.from('profiles').delete().eq('id', id);
      if (error) throw error;
      
      if (classId) {
        await supabase.from('classes').update({ teacher_id: null }).eq('id', classId);
      }
      toast.dismiss(toastId);
      toast.success('Teacher profile deleted');
    } catch (error) {
      toast.dismiss(toastId);
      console.error(error);
      toast.error('Failed to delete teacher');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-primary tracking-tight">Manage Teachers</h1>
        <Dialog>
          <DialogTrigger render={<Button className="gap-2"><Plus className="h-4 w-4" /> Add Teacher</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Teacher</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Username</Label>
                <Input value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Assigned Class</Label>
                <Select onValueChange={val => setFormData({...formData, classId: val})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleAddTeacher} disabled={loading}>Add Teacher</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Username</TableHead>
              <TableHead>Class</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teachers.map(t => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell>{t.username}</TableCell>
                <TableCell>{classes.find(c => c.id === t.class_id)?.name || 'None'}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteTeacher(t.id, t.class_id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <DashboardLayout role="admin">
      <Routes>
        <Route path="/" element={<AdminOverview />} />
        <Route path="/classes" element={<AdminClasses />} />
        <Route path="/teachers" element={<AdminTeachers />} />
      </Routes>
    </DashboardLayout>
  );
}
