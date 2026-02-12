import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

// Correct answers kept server-side only — never sent to the client
const CORRECT_ANSWERS: Record<string, string> = {
  q1: 'light',
  q2: 'park',
  q3: 'games',
  q4: 'to',
  q5: 'When',
  q6: 'was',
  q7: 'first',
  q8: 'the',
  q9: 'fifteen',
  q10: 'picnic',
  q11: 'poster',
  q12: 'results',
  q13: 'up',
  q14: 'interesting',
  q15: 'that',
  q16: 'several',
  q17: 'player',
  q18: 'two',
  q19: 'system',
  q20: 'reasons',
  q21: 'least',
  q22: 'so',
  q23: 'with',
  q24: 'players',
  q25: 'the',
  q26: 'be',
  q27: 'others',
  q28: 'paper',
  q29: 'the',
  q30: 'know',
  q31: 'standings',
  q32: 'players',
  q33: 'is',
  q34: 'behind',
  q35: 'see',
  q36: 'coaches',
  q37: 'visitor',
  q38: 'was',
  q39: 'In',
  q40: 'the',
  q41: 'and',
  q42: 'All',
  q43: 'embarrassed',
  q44: 'adults',
  q45: 'of',
  q46: 'the',
  q47: 'chosen',
  q48: 'and',
  q49: 'with',
  q50: 'themselves',
  q51: 'would',
  q52: 'and',
  q53: 'Saturday',
};

const TOTAL_QUESTIONS = Object.keys(CORRECT_ANSWERS).length;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { answers, studentName } = body as {
      answers: Record<string, string>;
      studentName: string;
    };

    if (!studentName || typeof studentName !== 'string' || studentName.trim().length === 0) {
      return NextResponse.json({ error: 'Student name is required.' }, { status: 400 });
    }

    // Score the quiz
    let correctCount = 0;
    const details: string[] = [];

    for (const [qName, correctAnswer] of Object.entries(CORRECT_ANSWERS)) {
      const studentAnswer = answers[qName] ?? '(no answer)';
      const isCorrect = studentAnswer === correctAnswer;
      if (isCorrect) correctCount++;

      details.push(
        `${qName}: ${studentAnswer} ${isCorrect ? '✓' : '✗'}`
      );
    }

    const timestamp = new Date().toLocaleString('en-US', {
      timeZone: 'America/New_York',
      dateStyle: 'full',
      timeStyle: 'long',
    });

    const percentage = ((correctCount / TOTAL_QUESTIONS) * 100).toFixed(1);

    // Build email body
    const emailText = [
      `Reading Comprehension Quiz Report`,
      `==================================`,
      ``,
      `Student Name: ${studentName.trim()}`,
      `Submitted:    ${timestamp}`,
      `Score:        ${correctCount} / ${TOTAL_QUESTIONS} (${percentage}%)`,
      ``,
      `--- Answer Details ---`,
      ...details,
      ``,
      `--- End of Report ---`,
    ].join('\n');

    const emailHtml = `
      <h2>Reading Comprehension Quiz Report</h2>
      <table style="border-collapse:collapse; margin-bottom:16px;">
        <tr><td style="padding:4px 12px; font-weight:bold;">Student Name</td><td style="padding:4px 12px;">${studentName.trim()}</td></tr>
        <tr><td style="padding:4px 12px; font-weight:bold;">Submitted</td><td style="padding:4px 12px;">${timestamp}</td></tr>
        <tr><td style="padding:4px 12px; font-weight:bold;">Score</td><td style="padding:4px 12px;">${correctCount} / ${TOTAL_QUESTIONS} (${percentage}%)</td></tr>
      </table>
      <h3>Answer Details</h3>
      <table style="border-collapse:collapse; width:100%; max-width:500px;">
        <thead>
          <tr style="background:#f3f4f6;">
            <th style="padding:6px 12px; text-align:left; border-bottom:2px solid #d1d5db;">Question</th>
            <th style="padding:6px 12px; text-align:left; border-bottom:2px solid #d1d5db;">Answer</th>
            <th style="padding:6px 12px; text-align:center; border-bottom:2px solid #d1d5db;">Result</th>
          </tr>
        </thead>
        <tbody>
          ${Object.entries(CORRECT_ANSWERS)
            .map(([qName, correctAnswer]) => {
              const studentAnswer = answers[qName] ?? '(no answer)';
              const isCorrect = studentAnswer === correctAnswer;
              return `<tr>
                <td style="padding:4px 12px; border-bottom:1px solid #e5e7eb;">${qName}</td>
                <td style="padding:4px 12px; border-bottom:1px solid #e5e7eb;">${studentAnswer}</td>
                <td style="padding:4px 12px; text-align:center; border-bottom:1px solid #e5e7eb; color:${isCorrect ? '#16a34a' : '#dc2626'};">${isCorrect ? '✓' : '✗'}</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;

    // Send email
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to: process.env.EMAIL_TO,
        subject: `Quiz Report — ${studentName.trim()} — ${correctCount}/${TOTAL_QUESTIONS}`,
        text: emailText,
        html: emailHtml,
      });
    } catch (emailError) {
      console.error('Failed to send email:', emailError);
      // Still return the score even if email fails
    }

    // Return success — never reveal the score or correct answers
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
