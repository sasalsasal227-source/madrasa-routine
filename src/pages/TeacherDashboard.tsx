import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { supabase, isValidUsername, usernameToEmail } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import DashboardLayout from '../components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from '../components/ui/dialog';
import { Checkbox } from '../components/ui/checkbox';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { Plus, Trash2, Users, ClipboardCheck, Settings, Bell, Star, Calendar as CalendarIcon, FileText, Edit2, BrainCircuit, Clock, CheckCircle2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Calendar } from '../components/ui/calendar';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// --- Teacher Overview ---
function TeacherOverview() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({ students: 0, evaluationsToday: 0, pendingReviews: 0 });

  useEffect(() => {
    if (!profile?.classId) return;

    const fetchStats = async () => {
      const { count: studentsCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('class_id', profile.classId)
        .eq('role', 'student');

      const today = format(new Date(), 'yyyy-MM-dd');
      const { data: evals } = await supabase
        .from('evaluations')
        .select('*')
        .eq('class_id', profile.classId)
        .eq('date', today);

      const pending = evals?.filter(e => e.status === 'pending').length || 0;
      
      setStats({
        students: studentsCount || 0,
        evaluationsToday: evals?.length || 0,
        pendingReviews: pending
      });
    };

    fetchStats();

    const channel = supabase
      .channel('teacher-overview')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `class_id=eq.${profile.classId}` }, fetchStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'evaluations', filter: `class_id=eq.${profile.classId}` }, fetchStats)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Welcome, {profile?.name}</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-sm bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">My Students</CardTitle>
            <div className="p-2 bg-blue-50 rounded-lg">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.students}</div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Evaluations Today</CardTitle>
            <div className="p-2 bg-emerald-50 rounded-lg">
              <ClipboardCheck className="h-5 w-5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.evaluationsToday} / {stats.students}</div>
          </CardContent>
        </Card>
        <Card className={cn("border-none shadow-sm bg-white", stats.pendingReviews > 0 && "ring-2 ring-orange-200 bg-orange-50/30")}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Pending Reviews</CardTitle>
            <div className={cn("p-2 rounded-lg", stats.pendingReviews > 0 ? "bg-orange-100" : "bg-slate-100")}>
              <Bell className={cn("h-5 w-5", stats.pendingReviews > 0 ? "text-orange-600 animate-pulse" : "text-muted-foreground")} />
            </div>
          </CardHeader>
          <CardContent>
            <div className={cn("text-3xl font-bold", stats.pendingReviews > 0 ? "text-orange-700" : "text-foreground")}>{stats.pendingReviews}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// --- Student Management ---
function TeacherStudents() {
  const { profile } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: '', username: '', password: '' });

  const fetchStudents = async () => {
    if (!profile?.classId) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('class_id', profile.classId)
      .eq('role', 'student');
    setStudents(data || []);
  };

  useEffect(() => {
    fetchStudents();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('teacher-students')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `class_id=eq.${profile.classId}` }, fetchStudents)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  const handleAddStudent = async () => {
    if (!formData.name || !formData.username || !formData.password) {
      toast.error('Fill all fields');
      return;
    }
    if (!isValidUsername(formData.username)) {
      toast.error('Invalid username. Use only letters, numbers, and dots.');
      return;
    }
    setLoading(true);
    try {
      const email = usernameToEmail(formData.username);
      
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            role: 'student'
          }
        }
      });

      if (signUpError) throw signUpError;
      if (!data.user) throw new Error('Failed to create user');

      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        name: formData.name,
        username: formData.username,
        role: 'student',
        class_id: profile?.classId,
        teacher_id: profile?.id
      });

      if (profileError) throw profileError;

      setFormData({ name: '', username: '', password: '' });
      toast.success('Student added');
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    const toastId = toast.info('Deleting student...');
    try {
      const { error } = await supabase.from('profiles').delete().eq('id', id);
      if (error) throw error;
      toast.dismiss(toastId);
      toast.success('Student profile deleted');
    } catch (error) {
      toast.dismiss(toastId);
      console.error(error);
      toast.error('Failed to delete student');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-primary tracking-tight">My Students</h1>
        <Dialog>
          <DialogTrigger render={<Button className="gap-2"><Plus className="h-4 w-4" /> Add Student</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Student</DialogTitle>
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
            </div>
            <DialogFooter>
              <Button onClick={handleAddStudent} disabled={loading}>Add Student</Button>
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
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell>{s.username}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => handleDeleteStudent(s.id)}>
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

// --- Routine Builder ---
function TeacherRoutine() {
  const { profile } = useAuth();
  const [template, setTemplate] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [newTask, setNewTask] = useState({ name: '', maxMarks: 10 });

  const fetchRoutine = async () => {
    if (!profile?.classId) return;
    const { data } = await supabase
      .from('routine_templates')
      .select('*')
      .eq('class_id', profile.classId)
      .limit(1);

    if (data && data.length > 0) {
      setTemplate(data[0]);
      setTasks(data[0].tasks || []);
    }
  };

  useEffect(() => {
    fetchRoutine();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('teacher-routine')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'routine_templates', filter: `class_id=eq.${profile.classId}` }, fetchRoutine)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  const handleSaveRoutine = async () => {
    if (!profile?.classId) return;
    try {
      if (template) {
        await supabase
          .from('routine_templates')
          .update({ tasks })
          .eq('id', template.id);
      } else {
        await supabase
          .from('routine_templates')
          .insert({
            name: 'Daily Routine',
            teacher_id: profile.id,
            class_id: profile.classId,
            tasks
          });
      }
      toast.success('Routine saved');
    } catch (error) {
      toast.error('Failed to save routine');
    }
  };

  const addTask = () => {
    if (!newTask.name) return;
    setTasks([...tasks, { id: Math.random().toString(36).substr(2, 9), ...newTask }]);
    setNewTask({ name: '', maxMarks: 10 });
  };

  const removeTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Routine Builder</h1>
      <Card>
        <CardHeader>
          <CardTitle>Daily Tasks</CardTitle>
          <CardDescription>Define tasks and their maximum marks for daily evaluation.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 items-end">
            <div className="flex-1 space-y-2">
              <Label>Task Name</Label>
              <Input value={newTask.name} onChange={e => setNewTask({...newTask, name: e.target.value})} placeholder="e.g. Recitation" />
            </div>
            <div className="w-24 space-y-2">
              <Label>Max Marks</Label>
              <Input type="number" value={newTask.maxMarks} onChange={e => setNewTask({...newTask, maxMarks: parseInt(e.target.value)})} />
            </div>
            <Button onClick={addTask} variant="secondary">Add</Button>
          </div>

          <div className="space-y-2">
            {tasks.map(t => (
              <div key={t.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div>
                  <p className="font-semibold text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-500">Max Marks: {t.maxMarks}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => removeTask(t.id)} className="hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveRoutine} className="w-full">Save Routine Template</Button>
        </CardFooter>
      </Card>
    </div>
  );
}

// --- Quick Evaluation ---
function TeacherEvaluation() {
  const { profile } = useAuth();
  const { sendNotification } = useNotifications();
  const [students, setStudents] = useState<any[]>([]);
  const [template, setTemplate] = useState<any>(null);
  const [date, setDate] = useState<Date>(new Date());
  const [evaluations, setEvaluations] = useState<Record<string, any>>({});

  const fetchData = async () => {
    if (!profile?.classId) return;

    // Fetch students
    const { data: stds } = await supabase
      .from('profiles')
      .select('*')
      .eq('class_id', profile.classId)
      .eq('role', 'student');
    setStudents(stds || []);

    // Fetch template
    const { data: tmpl } = await supabase
      .from('routine_templates')
      .select('*')
      .eq('class_id', profile.classId)
      .limit(1);
    if (tmpl && tmpl.length > 0) setTemplate(tmpl[0]);

    // Fetch evaluations
    const dateStr = format(date, 'yyyy-MM-dd');
    const { data: evals } = await supabase
      .from('evaluations')
      .select('*')
      .eq('class_id', profile.classId)
      .eq('date', dateStr);
    
    const evalsMap: Record<string, any> = {};
    evals?.forEach(e => {
      evalsMap[e.student_id] = { id: e.id, ...e, studentId: e.student_id, classId: e.class_id, totalMarks: e.total_marks };
    });
    setEvaluations(evalsMap);
  };

  useEffect(() => {
    fetchData();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('teacher-eval')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `class_id=eq.${profile.classId}` }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'evaluations', filter: `class_id=eq.${profile.classId}` }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, date]);

  const calculateStars = (marks: number) => {
    if (marks >= 90) return 5;
    if (marks >= 75) return 4;
    if (marks >= 60) return 3;
    if (marks >= 40) return 2;
    return 1;
  };

  const toggleTask = async (studentId: string, taskId: string, maxMarks: number) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const currentEval = evaluations[studentId] || { 
      studentId, 
      classId: profile?.classId, 
      date: dateStr, 
      tasks: {}, 
      totalMarks: 0, 
      stars: 1,
      status: 'pending'
    };
    
    const newTasks = { ...currentEval.tasks };
    const isCompleted = !newTasks[taskId]?.completed;
    newTasks[taskId] = { completed: isCompleted, marks: isCompleted ? maxMarks : 0 };

    // Calculate total
    let total = 0;
    let possibleTotal = 0;
    template.tasks.forEach((t: any) => {
      total += newTasks[t.id]?.marks || 0;
      possibleTotal += t.maxMarks;
    });

    const percentage = (total / possibleTotal) * 100;
    const stars = calculateStars(percentage);

    const evalData = {
      student_id: studentId,
      class_id: profile?.classId,
      date: dateStr,
      tasks: newTasks,
      total_marks: total,
      stars,
      status: 'approved' 
    };

    try {
      if (currentEval.id) {
        await supabase
          .from('evaluations')
          .update(evalData)
          .eq('id', currentEval.id);
      } else {
        await supabase
          .from('evaluations')
          .insert(evalData);
      }
    } catch (error) {
      toast.error('Failed to update evaluation');
    }
  };

  const handleApprove = async (studentId: string, remarks: string) => {
    const currentEval = evaluations[studentId];
    if (!currentEval) return;

    try {
      await supabase
        .from('evaluations')
        .update({
          status: 'approved',
          remarks: remarks || 'Excellent work!'
        })
        .eq('id', currentEval.id);

      // Notify student
      await sendNotification({
        userId: studentId,
        title: 'Evaluation Approved',
        message: `Your evaluation for ${format(date, 'PP')} has been approved. Remarks: ${remarks || 'Excellent work!'}`,
        type: 'success',
        link: '/student/evaluate'
      });

      toast.success('Evaluation approved');
    } catch (error) {
      toast.error('Failed to approve');
    }
  };

  if (!template) return <div className="p-8 text-center">Please create a routine template first.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-4xl font-bold text-primary tracking-tight">Daily Evaluation</h1>
        <Popover>
          <PopoverTrigger render={
            <Button variant="outline" className="gap-2">
              <CalendarIcon className="h-4 w-4" />
              {format(date, 'PPP')}
            </Button>
          } />
          <PopoverContent className="w-auto p-0">
            <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus />
          </PopoverContent>
        </Popover>
      </div>

      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[150px]">Student</TableHead>
              {template.tasks.map((t: any) => (
                <TableHead key={t.id} className="text-center">{t.name}</TableHead>
              ))}
              <TableHead className="text-center">Total</TableHead>
              <TableHead className="text-center">Stars</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map(s => {
              const evalData = evaluations[s.id];
              return (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  {template.tasks.map((t: any) => (
                    <TableCell key={t.id} className="text-center">
                      <Checkbox 
                        checked={evalData?.tasks?.[t.id]?.completed || false} 
                        onCheckedChange={() => toggleTask(s.id, t.id, t.maxMarks)}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="text-center font-bold">
                    {evalData?.totalMarks || 0}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={cn("h-3 w-3", i < (evalData?.stars || 0) ? "fill-yellow-400 text-yellow-400" : "text-slate-300")} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {evalData ? (
                      <Badge variant={evalData.status === 'approved' ? 'default' : 'outline'} className={cn(
                        evalData.status === 'approved' ? "bg-green-100 text-green-700 hover:bg-green-100" : "bg-yellow-100 text-yellow-700 hover:bg-yellow-100"
                      )}>
                        {evalData.status === 'approved' ? 'Approved' : 'Pending'}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Not submitted</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {evalData && evalData.status === 'pending' && (
                      <Dialog>
                        <DialogTrigger render={<Button size="sm" variant="outline">Review</Button>} />
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Review Evaluation: {s.name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>Teacher Remarks</Label>
                              <Input id={`remarks-${s.id}`} placeholder="Enter feedback for student..." />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button onClick={() => {
                              const remarks = (document.getElementById(`remarks-${s.id}`) as HTMLInputElement).value;
                              handleApprove(s.id, remarks);
                            }}>
                              Approve & Save
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// --- Quiz Management ---
function TeacherQuiz() {
  const { profile } = useAuth();
  const { sendNotification } = useNotifications();
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newQuiz, setNewQuiz] = useState({
    title: '',
    description: '',
    timeLimit: 10,
    questions: [] as any[]
  });
  const [newQuestion, setNewQuestion] = useState({
    question: '',
    options: ['', '', '', ''],
    correctAnswer: 0
  });

  const fetchData = async () => {
    if (!profile?.classId) return;
    
    const { data: qzs } = await supabase
      .from('quizzes')
      .select('*')
      .eq('class_id', profile.classId)
      .order('created_at', { ascending: false });
    setQuizzes(qzs?.map(q => ({ ...q, isActive: q.is_active, createdAt: q.created_at, timeLimit: q.time_limit })) || []);

    const { data: subs } = await supabase
      .from('quiz_submissions')
      .select('*')
      .eq('class_id', profile.classId)
      .order('submitted_at', { ascending: false });
    setSubmissions(subs?.map(s => ({ ...s, quizId: s.quiz_id, studentId: s.student_id, studentName: s.student_name, totalQuestions: s.total_questions, timeTaken: s.time_taken, submittedAt: s.submitted_at })) || []);
  };

  useEffect(() => {
    fetchData();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('teacher-quiz')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes', filter: `class_id=eq.${profile.classId}` }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_submissions', filter: `class_id=eq.${profile.classId}` }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  const addQuestion = () => {
    if (!newQuestion.question || newQuestion.options.some(o => !o)) {
      toast.error('Fill all question fields');
      return;
    }
    setNewQuiz({
      ...newQuiz,
      questions: [...newQuiz.questions, { id: Math.random().toString(36).substr(2, 9), ...newQuestion }]
    });
    setNewQuestion({ question: '', options: ['', '', '', ''], correctAnswer: 0 });
  };

  const handleCreateQuiz = async () => {
    if (!newQuiz.title || newQuiz.questions.length === 0) {
      toast.error('Quiz needs a title and at least one question');
      return;
    }
    try {
      const { data: quizData, error: quizError } = await supabase.from('quizzes').insert({
        title: newQuiz.title,
        description: newQuiz.description,
        time_limit: newQuiz.timeLimit,
        questions: newQuiz.questions,
        teacher_id: profile?.id,
        class_id: profile?.classId,
        is_active: true
      }).select().single();

      if (quizError) throw quizError;

      // Notify students in class
      const { data: students } = await supabase
        .from('profiles')
        .select('id')
        .eq('class_id', profile?.classId)
        .eq('role', 'student');

      students?.forEach(async (student) => {
        await sendNotification({
          userId: student.id,
          title: 'New Quiz Published',
          message: `A new quiz "${newQuiz.title}" has been published.`,
          type: 'info',
          link: '/student/quiz'
        });
      });

      setIsCreating(false);
      setNewQuiz({ title: '', description: '', timeLimit: 10, questions: [] });
      toast.success('Quiz created and published');
    } catch (error) {
      console.error(error);
      toast.error('Failed to create quiz');
    }
  };

  const toggleQuizStatus = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase.from('quizzes').update({ is_active: !currentStatus }).eq('id', id);
      if (error) throw error;
      toast.success(`Quiz ${!currentStatus ? 'activated' : 'deactivated'}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    try {
      const { error } = await supabase.from('quizzes').delete().eq('id', id);
      if (error) throw error;
      toast.success('Quiz deleted');
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    try {
      const { error } = await supabase.from('quiz_submissions').delete().eq('id', id);
      if (error) throw error;
      toast.success('Submission deleted');
    } catch (error) {
      toast.error('Failed to delete submission');
    }
  };

  const getRankings = (quizId: string) => {
    return submissions
      .filter(s => s.quizId === quizId)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.timeTaken - b.timeTaken;
      });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-primary tracking-tight">Quiz Management</h1>
        <Button onClick={() => setIsCreating(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Create Quiz
        </Button>
      </div>

      {isCreating && (
        <Card className="border-primary/20 shadow-md">
          <CardHeader>
            <CardTitle>Create New Quiz</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Quiz Title</Label>
                <Input value={newQuiz.title} onChange={e => setNewQuiz({...newQuiz, title: e.target.value})} placeholder="e.g. Arabic Grammar Basics" />
              </div>
              <div className="space-y-2">
                <Label>Time Limit (minutes)</Label>
                <Input type="number" value={newQuiz.timeLimit} onChange={e => setNewQuiz({...newQuiz, timeLimit: parseInt(e.target.value)})} />
              </div>
            </div>
            
            <div className="border-t pt-6">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Plus className="h-4 w-4" /> Add Questions ({newQuiz.questions.length})
              </h3>
              <div className="space-y-4 bg-slate-50 p-4 rounded-xl border">
                <div className="space-y-2">
                  <Label>Question</Label>
                  <Input value={newQuestion.question} onChange={e => setNewQuestion({...newQuestion, question: e.target.value})} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {newQuestion.options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input 
                        type="radio" 
                        name="correct" 
                        checked={newQuestion.correctAnswer === i} 
                        onChange={() => setNewQuestion({...newQuestion, correctAnswer: i})}
                      />
                      <Input 
                        placeholder={`Option ${i + 1}`} 
                        value={opt} 
                        onChange={e => {
                          const opts = [...newQuestion.options];
                          opts[i] = e.target.value;
                          setNewQuestion({...newQuestion, options: opts});
                        }} 
                      />
                    </div>
                  ))}
                </div>
                <Button variant="secondary" onClick={addQuestion} className="w-full">Add Question to Quiz</Button>
              </div>
            </div>

            <div className="space-y-2">
              {newQuiz.questions.map((q, i) => (
                <div key={q.id} className="p-3 bg-white border rounded-lg flex justify-between items-center">
                  <span className="text-sm font-medium">{i + 1}. {q.question}</span>
                  <Button variant="ghost" size="icon" onClick={() => setNewQuiz({...newQuiz, questions: newQuiz.questions.filter(item => item.id !== q.id)})}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsCreating(false)}>Cancel</Button>
            <Button onClick={handleCreateQuiz}>Publish Quiz</Button>
          </CardFooter>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6">
        {quizzes.map(quiz => {
          const quizRankings = getRankings(quiz.id);
          return (
            <Card key={quiz.id} className="border-none shadow-sm bg-white overflow-hidden">
              <CardHeader className="bg-slate-50/50 border-b">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-xl">{quiz.title}</CardTitle>
                    <CardDescription className="flex items-center gap-4 mt-1">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {quiz.timeLimit} mins</span>
                      <span className="flex items-center gap-1"><BrainCircuit className="h-3 w-3" /> {quiz.questions.length} questions</span>
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      variant={quiz.isActive ? "default" : "outline"} 
                      size="sm"
                      onClick={() => toggleQuizStatus(quiz.id, quiz.isActive)}
                    >
                      {quiz.isActive ? 'Active' : 'Inactive'}
                    </Button>
                    <Dialog>
                      <DialogTrigger render={
                        <Button variant="ghost" size="icon">
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      } />
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Delete Quiz</DialogTitle>
                          <DialogDescription>
                            Are you sure you want to delete "{quiz.title}"? This action cannot be undone and all student submissions will be lost.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button variant="destructive" onClick={() => handleDeleteQuiz(quiz.id)}>Delete Permanently</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Leaderboard</h4>
                  {quizRankings.length > 0 ? (
                    <div className="space-y-2">
                      {quizRankings.slice(0, 5).map((s, i) => (
                        <div key={s.id} className={cn(
                          "flex items-center justify-between p-3 rounded-lg border",
                          i === 0 ? "bg-yellow-50 border-yellow-200" : i === 1 ? "bg-slate-50 border-slate-200" : "bg-white"
                        )}>
                          <div className="flex items-center gap-3">
                            <span className={cn(
                              "h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold",
                              i === 0 ? "bg-yellow-400 text-white" : i === 1 ? "bg-slate-400 text-white" : "bg-slate-100"
                            )}>
                              {i + 1}
                            </span>
                            <span className="font-medium">{s.studentName}</span>
                          </div>
                          <div className="flex items-center gap-6 text-sm">
                            <span className="flex items-center gap-1 text-emerald-600 font-bold">
                              <CheckCircle2 className="h-4 w-4" /> {s.score}/{s.totalQuestions}
                            </span>
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-4 w-4" /> {s.timeTaken}s
                            </span>
                            <Button variant="ghost" size="icon" onClick={() => handleDeleteSubmission(s.id)} className="h-8 w-8">
                              <Trash2 className="h-3 w-3 text-red-400" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No submissions yet.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// --- Reports ---
function TeacherReports() {
  const { profile } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>('all');
  const [reportType, setReportType] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!profile?.classId) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('class_id', profile.classId)
      .eq('role', 'student')
      .then(({ data }) => setStudents(data || []));
  }, [profile]);

  const generatePDF = async () => {
    setIsGenerating(true);
    try {
      const startDate = reportType === 'monthly' ? startOfMonth(selectedDate) : startOfYear(selectedDate);
      const endDate = reportType === 'monthly' ? endOfMonth(selectedDate) : endOfYear(selectedDate);
      
      let query = supabase
        .from('evaluations')
        .select('*')
        .eq('class_id', profile?.classId)
        .gte('date', format(startDate, 'yyyy-MM-dd'))
        .lte('date', format(endDate, 'yyyy-MM-dd'))
        .eq('status', 'approved');

      if (selectedStudent !== 'all') {
        query = query.eq('student_id', selectedStudent);
      }

      const { data: evalsData, error } = await query.order('date', { ascending: true });

      if (error) throw error;

      const evals = evalsData?.map(e => ({ ...e, studentId: e.student_id, totalMarks: e.total_marks })) || [];

      if (evals.length === 0) {
        toast.error('No approved evaluations found for the selected period.');
        return;
      }

      const doc = new jsPDF();
      const title = `Progress Report - ${reportType === 'monthly' ? format(selectedDate, 'MMMM yyyy') : format(selectedDate, 'yyyy')}`;
      
      doc.setFontSize(20);
      doc.setTextColor(37, 99, 235); // Primary Blue
      doc.text('ISM Madrasa', 105, 20, { align: 'center' });
      
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42); // Foreground
      doc.text(title, 105, 30, { align: 'center' });

      if (selectedStudent !== 'all') {
        const student = students.find(s => s.id === selectedStudent);
        doc.setFontSize(12);
        doc.text(`Student: ${student?.name}`, 14, 45);
        doc.text(`Student ID: #${student?.id?.slice(-6)}`, 14, 52);
      } else {
        doc.setFontSize(12);
        doc.text(`Class: ${profile?.className || 'General'}`, 14, 45);
      }

      const tableData = evals.map(e => [
        format(new Date(e.date), 'PP'),
        selectedStudent === 'all' ? (students.find(s => s.id === e.studentId)?.name || 'Unknown') : e.totalMarks,
        e.stars,
        e.remarks || '-'
      ]);

      const head = selectedStudent === 'all' 
        ? [['Date', 'Student', 'Stars', 'Remarks']]
        : [['Date', 'Marks', 'Stars', 'Remarks']];

      autoTable(doc, {
        startY: 60,
        head: head,
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [37, 99, 235] },
        alternateRowStyles: { fillColor: [241, 245, 249] },
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      const avgStars = evals.reduce((acc, curr) => acc + curr.stars, 0) / evals.length;
      
      doc.setFontSize(12);
      doc.text(`Total Evaluations: ${evals.length}`, 14, finalY);
      doc.text(`Average Star Rating: ${avgStars.toFixed(1)}`, 14, finalY + 7);

      doc.save(`Report_${format(new Date(), 'yyyyMMdd')}.pdf`);
      toast.success('Report generated successfully');
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate report');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Reports & Analytics</h1>
      <Card className="border-none shadow-sm bg-white">
        <CardHeader>
          <CardTitle>Generate Progress Report</CardTitle>
          <CardDescription>Select period and student to generate a detailed PDF report.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={(v: any) => setReportType(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Select Student</Label>
              <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Students</SelectItem>
                  {students.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Select {reportType === 'monthly' ? 'Month' : 'Year'}</Label>
              <Popover>
                <PopoverTrigger render={
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {reportType === 'monthly' ? format(selectedDate, 'MMMM yyyy') : format(selectedDate, 'yyyy')}
                  </Button>
                } />
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => d && setSelectedDate(d)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex items-end">
              <Button onClick={generatePDF} className="w-full gap-2" disabled={isGenerating}>
                <FileText className="h-4 w-4" />
                {isGenerating ? 'Generating...' : 'Download PDF'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Announcements ---
function TeacherAnnouncements() {
  const { profile } = useAuth();
  const { sendNotification } = useNotifications();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMessage, setEditMessage] = useState('');

  const fetchAnnouncements = async () => {
    if (!profile?.classId) return;
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .eq('class_id', profile.classId)
      .order('date', { ascending: false });
    setAnnouncements(data || []);
  };

  useEffect(() => {
    fetchAnnouncements();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('teacher-announcements')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements', filter: `class_id=eq.${profile.classId}` }, fetchAnnouncements)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  const handlePost = async () => {
    if (!message) return;
    try {
      const { error } = await supabase.from('announcements').insert({
        class_id: profile?.classId,
        message,
        date: new Date().toISOString(),
        created_by: profile?.name
      });

      if (error) throw error;

      // Notify students in class
      const { data: students } = await supabase
        .from('profiles')
        .select('id')
        .eq('class_id', profile?.classId)
        .eq('role', 'student');

      students?.forEach(async (student) => {
        await sendNotification({
          userId: student.id,
          title: 'New Announcement',
          message: message.length > 50 ? message.substring(0, 50) + '...' : message,
          type: 'info',
          link: '/student/announcements'
        });
      });

      setMessage('');
      toast.success('Announcement posted');
    } catch (error) {
      toast.error('Failed to post announcement');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('announcements').delete().eq('id', id);
      if (error) throw error;
      toast.success('Announcement deleted');
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const handleUpdate = async () => {
    if (!editingId || !editMessage) return;
    try {
      const { error } = await supabase.from('announcements').update({ message: editMessage }).eq('id', editingId);
      if (error) throw error;
      setEditingId(null);
      setEditMessage('');
      toast.success('Announcement updated');
    } catch (error) {
      toast.error('Failed to update');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Announcements</h1>
      <Card>
        <CardHeader>
          <CardTitle>Post New Announcement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input value={message} onChange={e => setMessage(e.target.value)} placeholder="Type your message here..." />
          <Button onClick={handlePost} className="w-full">Post Announcement</Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {announcements.map(a => (
          <Card key={a.id} className="border-none shadow-sm bg-white group">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start gap-4">
                <div className="flex-1">
                  <p className="text-slate-700 leading-relaxed">{a.message}</p>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Dialog>
                    <DialogTrigger render={
                      <Button variant="ghost" size="icon" onClick={() => { setEditingId(a.id); setEditMessage(a.message); }}>
                        <Edit2 className="h-4 w-4 text-blue-500" />
                      </Button>
                    } />
                    <DialogContent>
                      <DialogHeader><DialogTitle>Edit Announcement</DialogTitle></DialogHeader>
                      <div className="py-4">
                        <Input value={editMessage} onChange={e => setEditMessage(e.target.value)} />
                      </div>
                      <DialogFooter>
                        <Button onClick={handleUpdate}>Save Changes</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
              <div className="mt-4 flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                <span>By {a.created_by}</span>
                <span>{format(new Date(a.date), 'PPp')}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function TeacherDashboard() {
  return (
    <DashboardLayout role="teacher">
      <Routes>
        <Route path="/" element={<TeacherOverview />} />
        <Route path="/students" element={<TeacherStudents />} />
        <Route path="/routine" element={<TeacherRoutine />} />
        <Route path="/evaluate" element={<TeacherEvaluation />} />
        <Route path="/announcements" element={<TeacherAnnouncements />} />
        <Route path="/reports" element={<TeacherReports />} />
        <Route path="/quiz" element={<TeacherQuiz />} />
      </Routes>
    </DashboardLayout>
  );
}
