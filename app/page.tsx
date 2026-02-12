'use client';

import Choice from '@/components/choice';
import { useState, useEffect, useCallback, useRef } from 'react';

const TIMER_SECONDS = 3 * 60; // 3 minutes
const RETRY_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const STORAGE_KEY = 'quiz_last_submission';

export default function Home() {
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [canRetry, setCanRetry] = useState(true);
  const [minutesUntilRetry, setMinutesUntilRetry] = useState(0);
  const [studentName, setStudentName] = useState('');


  // Refs to track latest state for the unload handler (closures capture stale values)
  const answersRef = useRef(answers);
  const studentNameRef = useRef(studentName);
  const startedRef = useRef(started);
  const submittedRef = useRef(submitted);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { studentNameRef.current = studentName; }, [studentName]);
  useEffect(() => { startedRef.current = started; }, [started]);
  useEffect(() => { submittedRef.current = submitted; }, [submitted]);

  // Auto-submit when the user closes / refreshes / navigates away
  useEffect(() => {
    const submitOnUnload = () => {
      if (!startedRef.current || submittedRef.current) return;
      const payload = JSON.stringify({
        answers: answersRef.current,
        studentName: studentNameRef.current,
      });
      navigator.sendBeacon('/api/submit', new Blob([payload], { type: 'application/json' }));
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    };

    window.addEventListener('beforeunload', submitOnUnload);

    return () => {
      window.removeEventListener('beforeunload', submitOnUnload);
    };
  }, []);

  const handleSelect = useCallback((name: string, value: string) => {
    if (!submitted) {
      setAnswers((prev) => ({ ...prev, [name]: value }));
    }
  }, [submitted]);

  // Check localStorage for retry cooldown on mount
  useEffect(() => {
    const lastSubmissionTime = localStorage.getItem(STORAGE_KEY);
    if (lastSubmissionTime) {
      const lastTime = parseInt(lastSubmissionTime, 10);
      const timeElapsed = Date.now() - lastTime;
      const timeRemaining = RETRY_COOLDOWN_MS - timeElapsed;

      if (timeRemaining > 0) {
        setCanRetry(false);
        setMinutesUntilRetry(Math.ceil(timeRemaining / 1000 / 60));
      }
    }
  }, []);

  // Update retry countdown timer
  useEffect(() => {
    if (canRetry) return;

    const interval = setInterval(() => {
      const lastSubmissionTime = localStorage.getItem(STORAGE_KEY);
      if (lastSubmissionTime) {
        const lastTime = parseInt(lastSubmissionTime, 10);
        const timeElapsed = Date.now() - lastTime;
        const timeRemaining = RETRY_COOLDOWN_MS - timeElapsed;

        if (timeRemaining <= 0) {
          setCanRetry(true);
          setMinutesUntilRetry(0);
        } else {
          setMinutesUntilRetry(Math.ceil(timeRemaining / 1000 / 60));
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [canRetry]);

  const questionNames = [
    'q1','q2','q3','q4','q5','q6','q7','q8','q9','q10',
    'q11','q12','q13','q14','q15','q16','q17','q18','q19','q20',
    'q21','q22','q23','q24','q25','q26','q27','q28','q29','q30',
    'q31','q32','q33','q34','q35','q36','q37','q38','q39','q40',
    'q41','q42','q43','q44','q45','q46','q47','q48','q49','q50',
    'q51','q52','q53',
  ];

  const handleSubmit = useCallback(async () => {
    // Check for unanswered questions
    const unansweredCount = questionNames.filter((q) => !answers[q]).length;
    
    if (unansweredCount > 0) {
      const confirmed = window.confirm(
        `You have ${unansweredCount} unanswered question${unansweredCount > 1 ? 's' : ''}. Do you want to submit anyway?`
      );
      if (!confirmed) {
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, studentName }),
      });
      await res.json();
    } catch (err) {
      console.error('Submission failed:', err);
    }

    setSubmitted(true);
    setSubmitting(false);
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
    setCanRetry(false);
    setMinutesUntilRetry(10);
  }, [answers, questionNames, studentName]);

  // Timer countdown
  useEffect(() => {
    if (!started || submitted) return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    const interval = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [started, submitted, timeLeft, handleSubmit]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  const c = (name: string, options: string[]) => (
    <Choice
      name={name}
      options={options}
      selected={answers[name] || null}
      onSelect={handleSelect}
      submitted={submitted}
    />
  );

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="max-w-2xl w-full p-8">
        {/* Timer bar */}
        {started && (
          <div className="sticky top-0 bg-white z-10 pb-4 mb-4 border-b flex items-center justify-between">
            <span className={`font-mono text-lg ${timeLeft <= 30 ? 'text-red-600 animate-pulse' : 'text-gray-800'}`}>
              ⏱ {minutes}:{seconds.toString().padStart(2, '0')}
            </span>
            {submitted && (
              <span className="text-lg font-semibold text-green-600">
                Submitted!
              </span>
            )}
          </div>
        )}

        {/* Start screen */}
        {!started && (
          <div className="flex flex-col items-center gap-6">
            <h1 className="text-2xl font-bold">Reading Comprehension</h1>
            {canRetry ? (
              <>
                <p className="text-gray-600 text-center">You will have 3 minutes to read the passage and answer the questions. Enter your name and press Start when you are ready.</p>
                <input
                  type="text"
                  placeholder="Your full name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full max-w-xs px-4 py-2 border border-gray-300 rounded-lg text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={() => { if (studentName.trim()) setStarted(true); }}
                  disabled={!studentName.trim()}
                  className={`px-8 py-3 text-white rounded-lg text-lg font-semibold transition-colors cursor-pointer ${
                    studentName.trim()
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-gray-400 cursor-not-allowed'
                  }`}
                >
                  Start
                </button>
              </>
            ) : (
              <>
                <p className="text-center text-red-600 font-semibold">You've already completed this quiz.</p>
                <p className="text-gray-600 text-center">Please try again in <span className="font-bold text-lg">{minutesUntilRetry}</span> minute{minutesUntilRetry > 1 ? 's' : ''}.</p>
                <button
                  disabled
                  className="px-8 py-3 bg-gray-400 text-white rounded-lg text-lg font-semibold cursor-not-allowed"
                >
                  Start (Locked)
                </button>
              </>
            )}
          </div>
        )}

        {/* Reading content — hidden until started */}
        {started && (
          <>
            <div className="prose prose-lg leading-relaxed space-y-4 text-gray-800">
              <p>
                On almost every Saturday morning, Henry and his friends did the same thing. As soon as there was enough{' '}
                {c('q1', ['light', 'bridge', 'warm'])}{' '}
                to see, they met at the{' '}
                {c('q2', ['nest', 'park', 'brown'])}{' '}
                near his house for a few{' '}
                {c('q3', ['stares', 'games', 'knock'])}{' '}
                of basketball. Afterward, they went down{' '}
                {c('q4', ['an', 'mud', 'to'])}{' '}
                the firehouse for a pancake breakfast.
              </p>

              <p>
                {c('q5', ['About', 'When', 'Spot'])}{' '}
                Henry arrived at the park, Christie{' '}
                {c('q6', ['was', 'land', 'few'])}{' '}
                already there. They were usually the{' '}
                {c('q7', ['first', 'great', 'empty'])}{' '}
                to arrive, and the rest of{' '}
                {c('q8', ['way', 'took', 'the'])}{' '}
                players trickled in over the next{' '}
                {c('q9', ['cloudy', 'fifteen', 'stopped'])}{' '}
                minutes. Christie was standing beside a{' '}
                {c('q10', ['picnic', 'kitten', 'threw'])}{' '}
                table, laying out enormous sheets of{' '}
                {c('q11', ['soup', 'round', 'poster'])}{' '}
                paper. On the paper, were the{' '}
                {c('q12', ['station', 'results', 'closer'])}{' '}
                of games that had been played{' '}
                {c('q13', ['up', 'am', 'day'])}{' '}
                to the current date.
              </p>

              <p>
                The most{' '}
                {c('q14', ['hungry', 'numbered', 'interesting'])}{' '}
                part of this basketball league was{' '}
                {c('q15', ['some', 'that', 'camp'])}{' '}
                every player was a member of{' '}
                {c('q16', ['several', 'frightened', 'evening'])}{' '}
                teams. On the same Saturday, each{' '}
                {c('q17', ['circus', 'slowly', 'player'])}{' '}
                would be part of at least{' '}
                {c('q18', ['sky', 'two', 'get'])}{' '}
                teams. Although it sounds confusing, the{' '}
                {c('q19', ['system', 'branch', 'already'])}{' '}
                worked well for a number of{' '}
                {c('q20', ['sounds', 'reasons', 'terrible'])}{'. '}
                Everybody got to play on at{' '}
                {c('q21', ['least', 'bounced', 'rocky'])}{' '}
                one winning team. Players who weren&apos;t{' '}
                {c('q22', ['if', 'bus', 'so'])}{' '}
                good were often on a team{' '}
                {c('q23', ['down', 'with', 'ready'])}{' '}
                some of the best players and{' '}
                {c('q24', ['paints', 'nights', 'players'])}{' '}
                never became angry with members of{' '}
                {c('q25', ['the', 'hot', 'face'])}{' '}
                other teams because they would eventually{' '}
                {c('q26', ['if', 'put', 'be'])}{' '}
                on the same team as the{' '}
                {c('q27', ['others', 'changes', 'picked'])}{'.'}
              </p>

              <p>
                Henry helped Christie put the poster{' '}
                {c('q28', ['brother', 'string', 'paper'])}{' '}
                up on the bulletin board near{' '}
                {c('q29', ['are', 'the', 'wait'])}{' '}
                basketball court. If someone who didn&apos;t{' '}
                {c('q30', ['ring', 'afraid', 'know'])}{' '}
                the system looked at the team{' '}
                {c('q31', ['cutting', 'standings', 'planted'])}{', '}
                they would think that hundreds of{' '}
                {c('q32', ['players', 'footprints', 'answers'])}{' '}
                were involved.
              </p>

              <p>
                &ldquo;Your record keeping system{' '}
                {c('q33', ['is', 'or', 'ate'])}{' '}
                very impressive,&rdquo; said a voice from{' '}
                {c('q34', ['into', 'behind', 'card'])}{' '}
                them. Henry and Christie turned to{' '}
                {c('q35', ['bat', 'fill', 'see'])}{' '}
                one of the high school basketball{' '}
                {c('q36', ['breads', 'coaches', 'silver'])}{' '}
                behind them. She was a regular{' '}
                {c('q37', ['visitor', 'haircut', 'widest'])}{' '}
                to the Saturday morning games, as{' '}
                {c('q38', ['ride', 'face', 'was'])}{' '}
                the coach of the boys&apos; team.{' '}
                {c('q39', ['Us', 'In', 'Lay'])}{' '}
                addition to these coaches, some of{' '}
                {c('q40', ['the', 'car', 'lion'])}{' '}
                parents often came to the game{' '}
                {c('q41', ['try', 'and', 'sure'])}{' '}
                joined the players for breakfast afterward.
              </p>

              <p>
                {c('q42', ['Day', 'Jar', 'All'])}{' '}
                of the players were a little{' '}
                {c('q43', ['embarrassed', 'snowflake', 'mountain'])}{' '}
                to be playing in front of{' '}
                {c('q44', ['mouths', 'adults', 'closes'])}{', '}
                but they also felt a sense{' '}
                {c('q45', ['of', 'an', 'fun'])}{' '}
                pride. Over the years, many of{' '}
                {c('q46', ['rat', 'the', 'like'])}{' '}
                players from the Saturday league were{' '}
                {c('q47', ['points', 'chosen', 'shade'])}{' '}
                for the high school teams. Christie{' '}
                {c('q48', ['bat', 'lake', 'and'])}{' '}
                Henry spent a few minutes talking{' '}
                {c('q49', ['with', 'since', 'well'])}{' '}
                the coach, and then they excused{' '}
                {c('q50', ['anybody', 'themselves', 'frightened'])}{' '}
                when other players started arriving. They{' '}
                {c('q51', ['would', 'hurry', 'bumpy'])}{' '}
                warm up for a few minutes,{' '}
                {c('q52', ['sea', 'give', 'and'])}{' '}
                then the first game of the{' '}
                {c('q53', ['Saturday', 'ground', 'wonder'])}{' '}
                Morning Basketball League would begin.
              </p>
            </div>

            {/* Submit button */}
            {!submitted && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className={`px-8 py-3 text-white rounded-lg text-lg font-semibold transition-colors cursor-pointer ${
                    submitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
                  }`}
                >
                  {submitting ? 'Submitting...' : 'Submit'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
