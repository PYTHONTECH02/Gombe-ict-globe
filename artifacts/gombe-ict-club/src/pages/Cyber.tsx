import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { CYBER_TRACKS, MOCK_QUIZ_QUESTIONS, MOCK_EXAM_QUESTIONS } from '@/lib/bootcamp-data';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'wouter';

export default function Cyber() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [progress, setProgress] = useState<any[]>([]);
  const [scores, setScores] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  
  const [activeLesson, setActiveLesson] = useState<{trackId: string, lessonId: number} | null>(null);
  const [activeExam, setActiveExam] = useState<{trackId: string} | null>(null);
  const [loading, setLoading] = useState(true);

  // Load progress
  useEffect(() => {
    async function loadData() {
      if (!user) {
        setLoading(false);
        return;
      }
      try {
        const [progRes, scoresRes, boardRes] = await Promise.all([
          supabase.from('cyber_progress').select('*').eq('user_id', user.id),
          supabase.from('cyber_exam_scores').select('*').eq('user_id', user.id),
          supabase.from('cyber_exam_scores').select('*, profiles(full_name, email)').order('score', { ascending: false }).limit(10)
        ]);
        
        if (progRes.data) setProgress(progRes.data);
        if (scoresRes.data) setScores(scoresRes.data);
        if (boardRes.data) setLeaderboard(boardRes.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user]);

  const isLessonComplete = (trackId: string, lessonId: number) => {
    return progress.some(p => p.track_id === trackId && p.lesson_idx === lessonId);
  };

  const isTrackComplete = (trackId: string) => {
    return progress.filter(p => p.track_id === trackId).length === 5;
  };

  const getExamScore = (trackId: string) => {
    return scores.find(s => s.track_id === trackId)?.score;
  };

  const isTrackUnlocked = (idx: number) => {
    if (idx === 0) return true;
    const prevTrack = CYBER_TRACKS[idx - 1];
    return getExamScore(prevTrack.id) !== undefined;
  };

  const handleLessonComplete = async (trackId: string, lessonId: number) => {
    if (!user) return;
    try {
      await supabase.from('cyber_progress').insert([{
        user_id: user.id,
        track_id: trackId,
        lesson_idx: lessonId,
        completed_at: new Date().toISOString()
      }]);
      setProgress([...progress, { track_id: trackId, lesson_idx: lessonId }]);
      setActiveLesson(null);
      toast({ title: 'Lesson Complete!', description: 'Great job, keep going!' });
    } catch (e) {
      console.error(e);
    }
  };

  const handleExamComplete = async (trackId: string, score: number) => {
    if (!user) return;
    try {
      const grade = score >= 8 ? 'A' : score >= 6 ? 'B' : score >= 4 ? 'C' : 'F';
      await supabase.from('cyber_exam_scores').insert([{
        user_id: user.id,
        track_id: trackId,
        score,
        grade,
        taken_at: new Date().toISOString()
      }]);
      setScores([...scores, { track_id: trackId, score, grade }]);
      setActiveExam(null);
      toast({ title: 'Exam Complete!', description: `You scored ${score}/10` });
    } catch (e) {
      console.error(e);
    }
  };

  if (activeLesson) {
    return <QuizView 
      onComplete={() => handleLessonComplete(activeLesson.trackId, activeLesson.lessonId)} 
      onClose={() => setActiveLesson(null)} 
    />;
  }

  if (activeExam) {
    return <ExamView 
      onComplete={(score) => handleExamComplete(activeExam.trackId, score)} 
      onClose={() => setActiveExam(null)} 
    />;
  }

  return (
    <div className="flex-1 bg-[#030d03] text-white min-h-[calc(100vh-60px)] p-6 md:p-12 font-sans">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12">
          <div>
            <h1 className="font-display text-6xl md:text-8xl text-[#00E676] drop-shadow-[4px_4px_0_#0A0A0A]">CYBERSECURITY</h1>
            <p className="text-xl text-gray-300 font-bold max-w-2xl mt-4">
              Learn offensive and defensive security. Track your progress, pass exams, and climb the leaderboard.
            </p>
          </div>
          {!user && (
            <div className="mt-6 md:mt-0 bg-[#0A0A0A] p-4 neubrutalism-box-sm border-[#00E676]">
              <p className="mb-4">Sign in to track your progress.</p>
              <Link href="/auth" className="bg-[#00E676] text-[#0A0A0A] px-4 py-2 font-bold uppercase block text-center neubrutalism-box-sm">Sign In</Link>
            </div>
          )}
        </div>

        {/* Tracks */}
        <div className="space-y-16">
          {CYBER_TRACKS.map((track, idx) => {
            const unlocked = isTrackUnlocked(idx);
            const allLessonsDone = isTrackComplete(track.id);
            const examScore = getExamScore(track.id);
            const themeColor = track.theme === 'green' ? '#00E676' : track.theme === 'yellow' ? '#FFE500' : '#FF3B3B';

            return (
              <div key={track.id} className={`relative ${!unlocked ? 'opacity-50 pointer-events-none' : ''}`}>
                {!unlocked && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center">
                    <div className="bg-[#0A0A0A] text-white px-6 py-3 font-display text-2xl neubrutalism-box">
                      LOCKED - PASS PREVIOUS EXAM
                    </div>
                  </div>
                )}
                
                <h2 className="font-display text-4xl mb-6 flex items-center gap-4" style={{ color: themeColor }}>
                  TRACK 0{idx + 1}: {track.title}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {track.lessons.map((lesson, lIdx) => {
                    const isDone = isLessonComplete(track.id, lesson.id);
                    const isAvailable = lIdx === 0 || isLessonComplete(track.id, track.lessons[lIdx - 1].id);

                    return (
                      <div key={lesson.id} className={`bg-[#0A0A0A] p-6 border-[3px] flex flex-col ${isDone ? 'border-gray-600' : isAvailable ? `border-[${themeColor}]` : 'border-gray-800'}`}>
                        <div className="flex justify-between items-start mb-4">
                          <span className="font-display text-2xl text-gray-400">0{lesson.id}</span>
                          {isDone && <span className="bg-[#00E676] text-[#0A0A0A] px-2 py-1 text-xs font-bold uppercase">Done</span>}
                        </div>
                        <h3 className="font-bold text-xl mb-2 flex-1">{lesson.title}</h3>
                        <p className="text-gray-400 text-sm mb-6">{lesson.desc}</p>
                        
                        <button
                          disabled={!isAvailable || isDone || !user}
                          onClick={() => setActiveLesson({ trackId: track.id, lessonId: lesson.id })}
                          className={`w-full py-3 font-bold uppercase border-[3px] border-[#0A0A0A] transition-transform ${isDone ? 'bg-gray-800 text-gray-500' : isAvailable && user ? 'bg-white text-[#0A0A0A] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0_#0A0A0A]' : 'bg-gray-800 text-gray-600'}`}
                        >
                          {isDone ? 'Completed' : isAvailable ? 'Start Lesson' : 'Locked'}
                        </button>
                      </div>
                    );
                  })}

                  {/* Exam Card */}
                  <div className={`bg-[#0A0A0A] p-6 border-[3px] flex flex-col ${examScore !== undefined ? 'border-gray-600' : allLessonsDone ? `border-[${themeColor}]` : 'border-gray-800'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <span className="font-display text-2xl" style={{ color: themeColor }}>FINAL EXAM</span>
                      {examScore !== undefined && <span className="bg-[#00E676] text-[#0A0A0A] px-2 py-1 text-xs font-bold uppercase">Score: {examScore}/10</span>}
                    </div>
                    <h3 className="font-bold text-xl mb-2 flex-1">Track Certification</h3>
                    <p className="text-gray-400 text-sm mb-6">10 questions. 5 minutes. Pass to unlock next track.</p>
                    
                    <button
                      disabled={!allLessonsDone || !user || examScore !== undefined}
                      onClick={() => setActiveExam({ trackId: track.id })}
                      className={`w-full py-3 font-bold uppercase border-[3px] border-[#0A0A0A] transition-transform ${examScore !== undefined ? 'bg-gray-800 text-gray-500' : allLessonsDone && user ? 'bg-[#00E676] text-[#0A0A0A] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0_#0A0A0A]' : 'bg-gray-800 text-gray-600'}`}
                    >
                      {examScore !== undefined ? 'Passed' : allLessonsDone ? 'Take Exam' : 'Finish Lessons First'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Leaderboard */}
        <div className="mt-24">
          <h2 className="font-display text-5xl text-white mb-8 border-b-[3px] border-[#0A0A0A] pb-4">TOP HACKERS</h2>
          <div className="bg-[#0A0A0A] border-[3px] border-[#0A0A0A] neubrutalism-box overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-gray-900 border-b-[3px] border-[#0A0A0A]">
                <tr>
                  <th className="p-4 font-display text-xl">Rank</th>
                  <th className="p-4 font-display text-xl">Hacker</th>
                  <th className="p-4 font-display text-xl text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.length === 0 ? (
                  <tr><td colSpan={3} className="p-8 text-center text-gray-500">No exams taken yet.</td></tr>
                ) : leaderboard.map((row, i) => (
                  <tr key={row.id} className="border-b border-gray-800 last:border-0">
                    <td className="p-4 font-bold text-[#00E676]">#{i + 1}</td>
                    <td className="p-4 font-bold">{row.profiles?.full_name || row.profiles?.email || 'Unknown'}</td>
                    <td className="p-4 font-bold text-right text-[#FFE500]">{row.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuizView({ onComplete, onClose }: { onComplete: () => void, onClose: () => void }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const q = MOCK_QUIZ_QUESTIONS[currentIdx];

  const handleAnswer = (idx: number) => {
    if (idx === q.correct) setScore(s => s + 1);
    
    if (currentIdx < MOCK_QUIZ_QUESTIONS.length - 1) {
      setCurrentIdx(c => c + 1);
    } else {
      setShowResult(true);
    }
  };

  if (showResult) {
    const passed = score >= 4;
    return (
      <div className="flex-1 flex items-center justify-center bg-[#030d03] p-4 min-h-[calc(100vh-60px)]">
        <div className="bg-[#0A0A0A] border-[3px] border-white p-8 max-w-md w-full neubrutalism-box text-center">
          <h2 className="font-display text-5xl mb-4 text-white">QUIZ COMPLETE</h2>
          <p className="text-2xl mb-8 font-bold text-white">Score: {score}/5</p>
          {passed ? (
            <button onClick={onComplete} className="w-full bg-[#00E676] text-[#0A0A0A] py-4 font-bold uppercase neubrutalism-box-sm">Continue</button>
          ) : (
            <button onClick={onClose} className="w-full bg-[#FF3B3B] text-[#0A0A0A] py-4 font-bold uppercase neubrutalism-box-sm">Failed. Try Again</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center bg-[#030d03] p-4 min-h-[calc(100vh-60px)]">
      <div className="bg-[#0A0A0A] border-[3px] border-white p-8 max-w-2xl w-full neubrutalism-box text-white">
        <div className="flex justify-between mb-8 text-sm font-bold text-gray-500 uppercase">
          <span>Question {currentIdx + 1}/5</span>
          <button onClick={onClose} className="hover:text-white">Abort</button>
        </div>
        <h2 className="text-2xl font-bold mb-8">{q.q}</h2>
        <div className="space-y-4">
          {q.options.map((opt, i) => (
            <button 
              key={i} 
              onClick={() => handleAnswer(i)}
              className="w-full p-4 border-[3px] border-gray-700 text-left font-bold hover:border-white hover:bg-white hover:text-[#0A0A0A] transition-colors"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ExamView({ onComplete, onClose }: { onComplete: (score: number) => void, onClose: () => void }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(300);
  const q = MOCK_EXAM_QUESTIONS[currentIdx];

  useEffect(() => {
    if (timeLeft <= 0) {
      onComplete(score);
      return;
    }
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleAnswer = (idx: number) => {
    const newScore = idx === q.correct ? score + 1 : score;
    if (idx === q.correct) setScore(newScore);
    
    if (currentIdx < MOCK_EXAM_QUESTIONS.length - 1) {
      setCurrentIdx(c => c + 1);
    } else {
      onComplete(newScore);
    }
  };

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="flex-1 flex items-center justify-center bg-[#FF3B3B] p-4 min-h-[calc(100vh-60px)]">
      <div className="bg-[#0A0A0A] border-[3px] border-[#0A0A0A] p-8 max-w-2xl w-full neubrutalism-box text-white">
        <div className="flex justify-between items-center mb-8 pb-4 border-b-[3px] border-gray-800">
          <span className="font-bold text-gray-500 uppercase">Exam: Question {currentIdx + 1}/10</span>
          <span className="font-display text-3xl text-[#FFE500]">{mins}:{secs.toString().padStart(2, '0')}</span>
        </div>
        <h2 className="text-2xl font-bold mb-8">{q.q}</h2>
        <div className="space-y-4">
          {q.options.map((opt, i) => (
            <button 
              key={i} 
              onClick={() => handleAnswer(i)}
              className="w-full p-4 border-[3px] border-gray-700 text-left font-bold hover:border-white hover:bg-white hover:text-[#0A0A0A] transition-colors"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
