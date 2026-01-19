export interface FormField {
  tag: string;
  type: string;
  name: string | null;
  id: string | null;
  label: string | null;
  required: boolean;
  placeholder: string | null;
  autocomplete: string | null;
  constraints: {
    pattern: string | null;
    minlength: number | null;
    maxlength: number | null;
  };
  intent: string;
  intentScore: number;
}

export interface SubmitButton {
  tag: string;
  type: string;
  text: string;
}

export interface FormData {
  index: number;
  action: string | null;
  method: string;
  hasCaptcha: boolean;
  hasHoneypotLikely: boolean;
  fields: FormField[];
  submitButtons: SubmitButton[];
}

export interface FormInspectResult {
  source: {
    url: string | null;
    mode: 'url' | 'html';
  };
  forms: FormData[];
  emails?: string[];
}
