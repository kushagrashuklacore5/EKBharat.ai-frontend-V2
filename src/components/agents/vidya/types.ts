/**
 * Vidya's teaching vocabulary (ported from the Ek Bharat.AI Tutor demo, apps/tutor-demo/src/live).
 * States are what she is doing; actions are the gesture that expresses it.
 */
export type CharacterState =
  | 'idle' | 'hover' | 'greeting' | 'listening' | 'thinking' | 'speaking' | 'explaining' | 'pointing'
  | 'emphasizing' | 'encouraging' | 'celebrating' | 'asking_question' | 'summarising' | 'interrupted'

export type Action =
  | 'welcome_and_wave' | 'audience_explanation' | 'turn_towards_board' | 'point_to_board' | 'trace_equation'
  | 'explain_with_open_palms' | 'emphasize_important_point' | 'compare_with_both_hands' | 'ask_student_question'
  | 'attentive_listening' | 'thoughtful_pause' | 'encouraging_response' | 'celebrate_correct_answer'
  | 'supportive_wrong_answer' | 'conclude_lesson' | 'count_on_fingers'

export type Viseme = 'rest' | 'mbp' | 'fv' | 'aa' | 'ee' | 'oo' | 'oh' | 'l' | 'td' | 'kg'
export interface VisemeCue { t: number; v: Viseme }
export interface Vec { x: number; y: number }

export const STATE_ACTION: Record<CharacterState, Action> = {
  idle: 'audience_explanation', hover: 'welcome_and_wave', greeting: 'welcome_and_wave', listening: 'attentive_listening',
  thinking: 'thoughtful_pause', speaking: 'audience_explanation', explaining: 'explain_with_open_palms', pointing: 'point_to_board',
  emphasizing: 'emphasize_important_point', encouraging: 'encouraging_response', celebrating: 'celebrate_correct_answer',
  asking_question: 'ask_student_question', summarising: 'conclude_lesson', interrupted: 'attentive_listening',
}

export function stateFor(a: Action): CharacterState {
  switch (a) {
    case 'welcome_and_wave': return 'greeting'
    case 'emphasize_important_point': return 'emphasizing'
    case 'ask_student_question': return 'asking_question'
    case 'attentive_listening': return 'listening'
    case 'thoughtful_pause': return 'thinking'
    case 'encouraging_response': case 'supportive_wrong_answer': return 'encouraging'
    case 'celebrate_correct_answer': return 'celebrating'
    case 'conclude_lesson': return 'summarising'
    case 'audience_explanation': return 'speaking'
    case 'point_to_board': case 'trace_equation': case 'turn_towards_board': return 'pointing'
    default: return 'explaining'
  }
}
