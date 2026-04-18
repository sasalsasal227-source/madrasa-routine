import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import DashboardLayout from '../components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Label } from '../components/ui/label';
import { Star, Bell, Calendar as CalendarIcon, TrendingUp, ClipboardCheck, FileText, BrainCircuit, Clock, CheckCircle2, Trophy } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Calendar } from '../components/ui/calendar';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// --- Reports ---
function StudentReports() {
  const { profile } = useAuth();
  const [reportType, setReportType] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    if (!profile?.id) return;
    setIsGenerating(true);
    try {
      const startDate = reportType === 'monthly' ? startOfMonth(selectedDate) : startOfYear(selectedDate);
      const endDate = reportType === 'monthly' ? endOfMonth(selectedDate) : endOfYear(selectedDate);
      
      const { data: evalsData, error } = await supabase
        .from('evaluations')
        .select('*')
        .eq('student_id', profile.id)
        .gte('date', format(startDate, 'yyyy-MM-dd'))
        .lte('date', format(endDate, 'yyyy-MM-dd'))
        .eq('status', 'approved')
        .order('date', { ascending: true });

      if (error) throw error;
      const evals = evalsData || [];

      if (evals.length === 0) {
        toast.error('No approved evaluations found for the selected period.');
        return;
      }

      const doc = new jsPDF();
      const title = `My Progress Report - ${reportType === 'monthly' ? format(selectedDate, 'MMMM yyyy') : format(selectedDate, 'yyyy')}`;
      
      doc.setFontSize(20);
      doc.setTextColor(37, 99, 235);
      doc.text('ISM Madrasa', 105, 20, { align: 'center' });
      
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42);
      doc.text(title, 105, 30, { align: 'center' });

      doc.setFontSize(12);
      doc.text(`Student: ${profile.name}`, 14, 45);
      doc.text(`Student ID: #${profile.id.slice(-6)}`, 14, 52);

      const tableData = evals.map(e => [
        format(new Date(e.date), 'PP'),
        e.total_marks,
        e.stars,
        e.remarks || '-'
      ]);

      autoTable(doc, {
        startY: 60,
        head: [['Date', 'Marks', 'Stars', 'Remarks']],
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

      doc.save(`My_Report_${format(new Date(), 'yyyyMMdd')}.pdf`);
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
      <h1 className="text-4xl font-bold text-primary tracking-tight">My Reports</h1>
      <Card className="border-none shadow-sm bg-white">
        <CardHeader>
          <CardTitle>Download Progress Report</CardTitle>
          <CardDescription>Select a period to download your performance report as a PDF.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Report Type</Label>
              <div className="flex gap-2">
                <Button 
                  variant={reportType === 'monthly' ? 'default' : 'outline'} 
                  onClick={() => setReportType('monthly')}
                  className="flex-1"
                >
                  Monthly
                </Button>
                <Button 
                  variant={reportType === 'yearly' ? 'default' : 'outline'} 
                  onClick={() => setReportType('yearly')}
                  className="flex-1"
                >
                  Yearly
                </Button>
              </div>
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
              <Button onClick={generatePDF} className="w-full gap-2 h-10" disabled={isGenerating}>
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

// --- Quiz Section ---
function StudentQuiz() {
  const { profile } = useAuth();
  const { sendNotification } = useNotifications();
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isTakingQuiz, setIsTakingQuiz] = useState(false);
  const [startTime, setStartTime] = useState<number>(0);
  const [showLeaderboard, setShowLeaderboard] = useState<string | null>(null);
  const [leaderboardEntries, setLeaderboardEntries] = useState<any[]>([]);

  const fetchQuizzesAndSubmissions = async () => {
    if (!profile?.classId) return;

    const { data: qData } = await supabase
      .from('quizzes')
      .select('*')
      .eq('class_id', profile.classId)
      .eq('is_active', true);
    setQuizzes(qData?.map(q => ({ ...q, isActive: q.is_active, timeLimit: q.time_limit })) || []);

    const { data: sData } = await supabase
      .from('quiz_submissions')
      .select('*')
      .eq('student_id', profile.id)
      .eq('class_id', profile.classId);
    setSubmissions(sData?.map(s => ({ ...s, quizId: s.quiz_id, studentId: s.student_id, totalQuestions: s.total_questions, timeTaken: s.time_taken, submittedAt: s.submitted_at })) || []);
  };

  useEffect(() => {
    fetchQuizzesAndSubmissions();
    if (!profile?.classId) return;

    const channel = supabase
      .channel('student-quizzes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes', filter: `class_id=eq.${profile.classId}` }, fetchQuizzesAndSubmissions)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_submissions', filter: `class_id=eq.${profile.classId}` }, fetchQuizzesAndSubmissions)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  useEffect(() => {
    if (!showLeaderboard) {
      setLeaderboardEntries([]);
      return;
    }

    const fetchLeaderboard = async () => {
      const { data } = await supabase
        .from('quiz_submissions')
        .select('*')
        .eq('quiz_id', showLeaderboard)
        .eq('class_id', profile.classId)
        .order('score', { ascending: false })
        .order('time_taken', { ascending: true });
      
      setLeaderboardEntries(data?.map(s => ({ ...s, quizId: s.quiz_id, studentId: s.student_id, studentName: s.student_name, totalQuestions: s.total_questions, timeTaken: s.time_taken, submittedAt: s.submitted_at })) || []);
    };

    fetchLeaderboard();

    const channel = supabase
      .channel('quiz-leaderboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_submissions', filter: `quiz_id=eq.${showLeaderboard}` }, fetchLeaderboard)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [showLeaderboard]);

  useEffect(() => {
    let timer: any;
    if (isTakingQuiz && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleFinishQuiz();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isTakingQuiz, timeLeft]);

  const handleStartQuiz = (quiz: any) => {
    const hasSubmitted = submissions.some(s => s.quizId === quiz.id);
    if (hasSubmitted) {
      toast.error('You have already taken this quiz');
      return;
    }
    setActiveQuiz(quiz);
    setIsTakingQuiz(true);
    setCurrentQuestionIndex(0);
    setAnswers({});
    setTimeLeft(quiz.timeLimit * 60);
    setStartTime(Date.now());
  };

  const handleFinishQuiz = async () => {
    if (!activeQuiz) return;
    
    const timeTaken = Math.floor((Date.now() - startTime) / 1000);
    let score = 0;
    activeQuiz.questions.forEach((q: any) => {
      if (answers[q.id] === q.correctAnswer) {
        score++;
      }
    });

    try {
      const { error } = await supabase.from('quiz_submissions').insert({
        quiz_id: activeQuiz.id,
        student_id: profile?.id,
        student_name: profile?.name,
        class_id: profile?.classId,
        answers,
        score,
        total_questions: activeQuiz.questions.length,
        time_taken: timeTaken,
        submitted_at: new Date().toISOString()
      });

      if (error) throw error;

      // Notify teacher
      if (profile?.teacherId) {
        await sendNotification({
          userId: profile.teacherId,
          title: 'Quiz Submitted',
          message: `${profile.name} completed the quiz "${activeQuiz.title}" with a score of ${score}/${activeQuiz.questions.length}.`,
          type: 'info',
          link: '/teacher/quiz'
        });
      }

      toast.success('Quiz submitted successfully!');
      setIsTakingQuiz(false);
      setActiveQuiz(null);
    } catch (error) {
      toast.error('Failed to submit quiz');
    }
  };

  if (isTakingQuiz && activeQuiz) {
    const currentQuestion = activeQuiz.questions[currentQuestionIndex];
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Card className="border-primary/20 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{activeQuiz.title}</CardTitle>
              <CardDescription>Question {currentQuestionIndex + 1} of {activeQuiz.questions.length}</CardDescription>
            </div>
            <div className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full font-bold",
              timeLeft < 60 ? "bg-red-100 text-red-600 animate-pulse" : "bg-blue-100 text-blue-600"
            )}>
              <Clock className="h-4 w-4" />
              {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
            </div>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <div className="text-xl font-medium text-slate-800">
              {currentQuestion.question}
            </div>
            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options.map((opt: string, i: number) => (
                <Button
                   key={i}
                  variant={answers[currentQuestion.id] === i ? "default" : "outline"}
                  className={cn(
                    "justify-start h-14 text-left px-6 rounded-xl transition-all",
                    answers[currentQuestion.id] === i ? "ring-2 ring-primary ring-offset-2" : "hover:bg-slate-50"
                  )}
                  onClick={() => setAnswers({...answers, [currentQuestion.id]: i})}
                >
                  <span className="h-6 w-6 rounded-full border flex items-center justify-center mr-4 text-xs">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {opt}
                </Button>
              ))}
            </div>
          </CardContent>
          <CardFooter className="flex justify-between border-t pt-6">
            <Button 
              variant="ghost" 
              disabled={currentQuestionIndex === 0}
              onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
            >
              Previous
            </Button>
            {currentQuestionIndex === activeQuiz.questions.length - 1 ? (
              <Button onClick={handleFinishQuiz} className="bg-green-600 hover:bg-green-700">Finish Quiz</Button>
            ) : (
              <Button onClick={() => setCurrentQuestionIndex(prev => prev + 1)}>Next Question</Button>
            )}
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (showLeaderboard) {
    const quiz = quizzes.find(q => q.id === showLeaderboard);
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setShowLeaderboard(null)}>Back to Quizzes</Button>
          <h1 className="text-2xl font-bold">Leaderboard: {quiz?.title}</h1>
        </div>

        <Card className="border-none shadow-md bg-white overflow-hidden">
          <CardHeader className="bg-primary/5 pb-8">
            <div className="flex justify-center items-end gap-4 h-32 pt-4">
              {/* Podium */}
              {leaderboardEntries.length > 1 && (
                <div className="flex flex-col items-center group">
                  <div className="w-12 h-12 rounded-full bg-slate-200 border-2 border-white flex items-center justify-center mb-2 shadow-sm">
                    <span className="text-xs font-bold text-slate-500">2</span>
                  </div>
                  <div className="bg-slate-300 w-16 h-12 rounded-t-lg flex flex-col items-center justify-center p-2 group-hover:bg-slate-400 transition-colors">
                    <p className="text-[8px] font-bold text-slate-700 truncate w-full text-center">{leaderboardEntries[1]?.studentName}</p>
                    <p className="text-[10px] font-bold text-slate-900">{leaderboardEntries[1]?.score}</p>
                  </div>
                </div>
              )}
              {leaderboardEntries.length > 0 && (
                <div className="flex flex-col items-center group">
                  <Trophy className="h-8 w-8 text-yellow-500 mb-2 drop-shadow-md animate-bounce" />
                  <div className="w-14 h-14 rounded-full bg-yellow-100 border-2 border-yellow-400 flex items-center justify-center mb-2 shadow-md">
                    <span className="text-sm font-bold text-yellow-700">1</span>
                  </div>
                  <div className="bg-yellow-400 w-20 h-20 rounded-t-lg flex flex-col items-center justify-center p-2 group-hover:bg-yellow-500 transition-colors">
                    <p className="text-[10px] font-bold text-yellow-900 truncate w-full text-center">{leaderboardEntries[0]?.studentName}</p>
                    <p className="text-xs font-black text-yellow-950">{leaderboardEntries[0]?.score}</p>
                  </div>
                </div>
              )}
              {leaderboardEntries.length > 2 && (
                <div className="flex flex-col items-center group">
                  <div className="w-10 h-10 rounded-full bg-orange-50 border-2 border-orange-200 flex items-center justify-center mb-2 shadow-sm">
                    <span className="text-xs font-bold text-orange-600">3</span>
                  </div>
                  <div className="bg-orange-200 w-16 h-10 rounded-t-lg flex flex-col items-center justify-center p-2 group-hover:bg-orange-300 transition-colors">
                    <p className="text-[8px] font-bold text-orange-800 truncate w-full text-center">{leaderboardEntries[2]?.studentName}</p>
                    <p className="text-[10px] font-bold text-orange-950">{leaderboardEntries[2]?.score}</p>
                  </div>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="w-20 text-center">Rank</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="text-center">Score</TableHead>
                  <TableHead className="text-center">Time Taken</TableHead>
                  <TableHead className="text-right">Submission Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboardEntries.map((entry, index) => (
                  <TableRow key={entry.id} className={cn(entry.studentId === profile?.id && "bg-blue-50/50")}>
                    <TableCell className="text-center font-bold">
                      {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : index + 1}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {entry.studentName}
                        {entry.studentId === profile?.id && <Badge variant="outline" className="ml-2 text-[8px] py-0 h-4 min-content">You</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-center font-bold text-primary">{entry.score}/{entry.totalQuestions}</TableCell>
                    <TableCell className="text-center text-muted-foreground">{entry.timeTaken}s</TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">{format(new Date(entry.submittedAt), 'PPp')}</TableCell>
                  </TableRow>
                ))}
                {leaderboardEntries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No submissions yet for this quiz.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold text-primary tracking-tight">Quizzes</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-primary" /> Active Quizzes
          </h2>
          {quizzes.length > 0 ? quizzes.map(quiz => {
            const submission = submissions.find(s => s.quizId === quiz.id);
            return (
              <Card key={quiz.id} className="border-none shadow-sm bg-white overflow-hidden">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold">{quiz.title}</h3>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {quiz.timeLimit} mins</span>
                        <span className="flex items-center gap-1"><BrainCircuit className="h-3 w-3" /> {quiz.questions.length} Qs</span>
                      </div>
                    </div>
                    {submission ? (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                          Completed: {submission.score}/{submission.totalQuestions}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => setShowLeaderboard(quiz.id)}>
                          Rankings
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => setShowLeaderboard(quiz.id)}>
                          Rankings
                        </Button>
                        <Button size="sm" onClick={() => handleStartQuiz(quiz)}>Start Quiz</Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          }) : (
            <p className="text-muted-foreground italic">No active quizzes at the moment.</p>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" /> Recent Results
          </h2>
          {submissions.length > 0 ? submissions.map(s => {
            const quiz = quizzes.find(q => q.id === s.quizId);
            return (
              <Card key={s.id} className="border-none shadow-sm bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm">{quiz?.title || 'Quiz'}</p>
                    <div className="flex gap-2 mt-1">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">{format(new Date(s.submittedAt), 'PP')}</p>
                      <button 
                        onClick={() => setShowLeaderboard(s.quizId)}
                        className="text-[10px] text-primary hover:underline font-bold uppercase"
                      >
                        View Rankings
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-primary">{s.score}/{s.totalQuestions}</div>
                    <div className="text-[10px] text-muted-foreground">Time: {s.timeTaken}s</div>
                  </div>
                </CardContent>
              </Card>
            );
          }) : (
            <p className="text-muted-foreground italic">No results yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Student Overview ---
function StudentOverview() {
  const { profile } = useAuth();
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [avgStars, setAvgStars] = useState(0);
  const [recentEval, setRecentEval] = useState<any>(null);

  const fetchEvaluations = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('evaluations')
      .select('*')
      .eq('student_id', profile.id)
      .order('date', { ascending: false })
      .limit(30);
    
    const mapped = data?.map(e => ({ ...e, studentId: e.student_id, totalMarks: e.total_marks })) || [];
    setEvaluations(mapped);
    
    const approvedEvals = mapped.filter(e => e.status === 'approved');
    if (approvedEvals.length > 0) {
      const sum = approvedEvals.reduce((acc, curr) => acc + (curr.stars || 0), 0);
      setAvgStars(sum / approvedEvals.length);
      setRecentEval(approvedEvals[0]);
    }
  };

  useEffect(() => {
    fetchEvaluations();
    if (!profile?.id) return;

    const channel = supabase
      .channel('student-evaluations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'evaluations', filter: `student_id=eq.${profile.id}` }, fetchEvaluations)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  const chartData = [...evaluations]
    .filter(e => e.status === 'approved')
    .reverse()
    .map(e => ({
      date: format(new Date(e.date), 'MMM d'),
      marks: e.totalMarks,
      stars: e.stars
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-4xl font-bold text-primary tracking-tight">Assalamu Alaikum, {profile?.name}!</h1>
          <p className="text-muted-foreground mt-1">Here is your progress report for {format(new Date(), 'MMMM d, yyyy')}</p>
        </div>
        <div className="flex items-center gap-4 bg-white px-6 py-3 rounded-full border border-border shadow-sm">
          <div className="text-right">
            <div className="font-bold text-sm">{profile?.name}</div>
            <div className="text-xs text-muted-foreground">Student ID: #{profile?.id?.slice(-4)}</div>
          </div>
          <div className="h-10 w-10 rounded-full bg-muted border-2 border-white" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 border-none shadow-sm bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Performance Trend
            </CardTitle>
            <CardDescription>Your total marks over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="marks" stroke="#2563EB" strokeWidth={3} dot={{ r: 4, fill: '#2563EB' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-none shadow-sm bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Overall Standing</CardTitle>
            </CardHeader>
            <CardContent className="text-center py-6">
              <div className="flex justify-center gap-1 mb-2">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={cn("h-6 w-6", i < Math.round(avgStars) ? "fill-yellow-400 text-yellow-400" : "text-border")} />
                ))}
              </div>
              <div className="text-5xl font-bold my-2">{avgStars.toFixed(1)}</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Average Star Rating</div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Teacher Remarks</CardTitle>
            </CardHeader>
            <CardContent>
              {recentEval?.remarks ? (
                <p className="text-sm text-secondary-foreground italic leading-relaxed">"{recentEval.remarks}"</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">No remarks for the latest evaluation.</p>
              )}
              <div className="mt-4 text-xs font-bold text-primary">— Ustadh {profile?.teacherName || 'Ibrahim'}</div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-none shadow-sm bg-white">
        <CardHeader>
          <CardTitle>History</CardTitle>
          <CardDescription>Your daily routine records</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Total Marks</TableHead>
                <TableHead>Stars</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {evaluations.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{format(new Date(e.date), 'PP')}</TableCell>
                  <TableCell>{e.totalMarks}</TableCell>
                  <TableCell>
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={cn("h-3 w-3", i < e.stars ? "fill-yellow-400 text-yellow-400" : "text-slate-200")} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={e.status === 'approved' ? 'default' : 'outline'} className={cn(
                      e.status === 'approved' 
                        ? (e.stars >= 4 ? "bg-green-100 text-green-700" : e.stars >= 3 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700")
                        : "bg-slate-100 text-slate-600"
                    )}>
                      {e.status === 'approved' 
                        ? (e.stars >= 4 ? 'Excellent' : e.stars >= 3 ? 'Good' : 'Needs Work')
                        : 'Pending Review'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// --- Student Evaluation Submission ---
function StudentEvaluation() {
  const { profile } = useAuth();
  const { sendNotification } = useNotifications();
  const [template, setTemplate] = useState<any>(null);
  const [evalData, setEvalData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [submittedToday, setSubmittedToday] = useState(false);

  useEffect(() => {
    if (!profile?.classId) return;
    
    const fetchTemplate = async () => {
      const { data } = await supabase
        .from('routine_templates')
        .select('*')
        .eq('class_id', profile.classId)
        .limit(1)
        .single();
      if (data) {
        setTemplate(data);
      }
    };

    const fetchTodayEval = async () => {
      const dateStr = format(new Date(), 'yyyy-MM-dd');
      const { data } = await supabase
        .from('evaluations')
        .select('*')
        .eq('student_id', profile.id)
        .eq('date', dateStr)
        .limit(1);
      
      const first = data?.[0];
      if (first) {
        setEvalData({ ...first, studentId: first.student_id, classId: first.class_id, totalMarks: first.total_marks });
        setSubmittedToday(true);
      } else {
        setEvalData({
          student_id: profile.id,
          class_id: profile.classId,
          date: dateStr,
          tasks: {},
          total_marks: 0,
          stars: 0,
          status: 'pending'
        });
      }
    };

    fetchTemplate();
    fetchTodayEval();
  }, [profile]);

  const toggleTask = (taskId: string, maxMarks: number) => {
    if (submittedToday) return;
    
    const newTasks = { ...evalData.tasks };
    const isCompleted = !newTasks[taskId]?.completed;
    newTasks[taskId] = { completed: isCompleted, marks: isCompleted ? maxMarks : 0 };

    // Calculate total
    let total = 0;
    template.tasks.forEach((t: any) => {
      total += newTasks[t.id]?.marks || 0;
    });

    setEvalData({
      ...evalData,
      tasks: newTasks,
      total_marks: total
    });
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.from('evaluations').insert(evalData);
      if (error) throw error;
      
      // Notify teacher
      if (profile?.teacherId) {
        await sendNotification({
          userId: profile.teacherId,
          title: 'Evaluation Submitted',
          message: `${profile.name} has submitted their daily evaluation.`,
          type: 'info',
          link: '/teacher/evaluate'
        });
      }

      setSubmittedToday(true);
      toast.success('Evaluation submitted for review');
    } catch (error) {
      toast.error('Failed to submit evaluation');
    } finally {
      setLoading(false);
    }
  };

  if (!template) return <div className="p-8 text-center">No routine template found for your class.</div>;

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold text-primary tracking-tight">Daily Evaluation</h1>
        <p className="text-muted-foreground">Submit your daily routine progress for review</p>
      </div>

      <Card className="border-none shadow-sm bg-white">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{format(new Date(), 'PPPP')}</span>
            {submittedToday && (
              <Badge variant="outline" className={cn(
                evalData.status === 'approved' ? "bg-green-50 text-green-700 border-green-200" : "bg-orange-50 text-orange-700 border-orange-200"
              )}>
                {evalData.status === 'approved' ? 'Approved' : 'Pending Review'}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {template.tasks.map((task: any) => (
            <div key={task.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-border">
              <div className="flex items-center gap-3">
                <Checkbox 
                  id={task.id} 
                  checked={evalData?.tasks?.[task.id]?.completed || false}
                  onCheckedChange={() => toggleTask(task.id, task.maxMarks)}
                  disabled={submittedToday}
                />
                <label htmlFor={task.id} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  {task.name}
                </label>
              </div>
              <div className="text-xs font-bold text-muted-foreground">
                Max: {task.maxMarks}
              </div>
            </div>
          ))}
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <div className="w-full flex justify-between items-center px-2">
            <span className="text-sm font-medium">Total Marks:</span>
            <span className="text-2xl font-bold text-primary">{evalData?.total_marks || 0}</span>
          </div>
          {!submittedToday && (
            <Button onClick={handleSubmit} className="w-full h-12 rounded-xl" disabled={loading}>
              {loading ? 'Submitting...' : 'Submit to Teacher'}
            </Button>
          )}
          {submittedToday && evalData.status === 'approved' && (
            <div className="w-full p-4 bg-emerald-50 rounded-xl border border-emerald-100">
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-widest mb-2">Teacher Remarks</p>
              <p className="text-sm italic text-emerald-900">"{evalData.remarks || 'Excellent work today!'}"</p>
              <div className="flex gap-1 mt-3">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={cn("h-4 w-4", i < evalData.stars ? "fill-yellow-400 text-yellow-400" : "text-slate-200")} />
                ))}
              </div>
            </div>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

// --- Student Announcements ---
function StudentAnnouncements() {
  const { profile } = useAuth();
  const [announcements, setAnnouncements] = useState<any[]>([]);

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
      .channel('student-announcements')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements', filter: `class_id=eq.${profile.classId}` }, fetchAnnouncements)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-primary tracking-tight">Announcements</h1>
      <Card className="border-none shadow-sm bg-white">
        <CardContent className="pt-6 space-y-4">
          {announcements.length > 0 ? announcements.map(a => (
            <div key={a.id} className="bg-slate-50 border-l-4 border-primary p-5 rounded-r-xl">
              <div className="flex justify-between items-center mb-2">
                <strong className="text-sm text-foreground">{a.title || 'Announcement'}</strong>
                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{format(new Date(a.date), 'MMM d, yyyy')}</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{a.message}</p>
            </div>
          )) : (
            <div className="text-center py-12 text-muted-foreground">No announcements for your class.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function StudentDashboard() {
  return (
    <DashboardLayout role="student">
      <Routes>
        <Route path="/" element={<StudentOverview />} />
        <Route path="/evaluate" element={<StudentEvaluation />} />
        <Route path="/announcements" element={<StudentAnnouncements />} />
        <Route path="/reports" element={<StudentReports />} />
        <Route path="/quiz" element={<StudentQuiz />} />
      </Routes>
    </DashboardLayout>
  );
}
