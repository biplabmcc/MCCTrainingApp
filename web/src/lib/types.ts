export interface CourseSummary {
  courseId: number; title: string; description?: string; totalSessions: number; completedSessions: number
  minSessionsRequired: number; isAssignmentUnlocked: boolean; assignmentStatus: string; started: boolean
}
export interface SessionItem {
  sessionId: number; title: string; description?: string; durationSeconds: number
  state: 'NotStarted' | 'InProgress' | 'Completed'; watchedSeconds: number
}
export interface CourseDetail { course: CourseSummary; sessions: SessionItem[]; assignmentId: number | null }
export interface LatestSession {
  sessionId: number; courseId: number; title: string; courseTitle: string; durationSeconds: number
}
export interface Question {
  questionId: number; questionText: string; questionType: 'SingleChoice' | 'MultipleChoice' | 'ShortText' | 'LongText'
  marks: number; isRequired: boolean; options: { optionId: number; optionText: string }[]
  answerText: string | null; selectedOptionIds: number[]
}
export interface AssignmentView {
  assignmentId: number; title: string; instructions?: string; attemptsUsed: number; attemptsAllowed: number
  canAnswer: boolean; questions: Question[]
}
export interface MyAssignment {
  courseId: number; courseTitle: string; completedSessions: number; minSessionsRequired: number; isUnlocked: boolean
  assignmentId: number | null; title: string | null; status: string; attemptsUsed: number; attemptsAllowed: number
  canAnswer: boolean; lastSubmissionId: number | null
}
export interface SubmissionSummary {
  submissionId: number; fullName: string; courseTitle: string; assignmentTitle: string; attemptNo: number
  status: string; submittedAt: string; totalScore: number | null; passMarks: number | null
}
export interface AnswerView {
  answerId: number; questionText: string; maxMarks: number; answerText: string | null; selectedOptions: string[]
  marksAwarded: number | null; evaluatorComment: string | null
}
export interface SubmissionDetail { submission: SubmissionSummary; answers: AnswerView[] }
export interface Notice { noticeId: number; title: string; message: string; createdAt: string }
export interface TrainingEvent {
  eventId: number; title: string; eventDate: string; startTime: string | null; details: string | null
}
