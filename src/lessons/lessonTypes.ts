export interface Lesson {
  title: string;
  objective: string;
  steps: string[];
  mobileSteps?: string[];
  example: { title: string; fields: [label: string, value: string][] };
  result: string;
  manual?: string;
}
