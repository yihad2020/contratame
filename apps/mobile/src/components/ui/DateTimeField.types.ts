export type DateTimeFieldProps = {
  label: string;
  mode: 'date' | 'time';
  value: string;
  onChange: (value: string) => void;
  error?: string;
  helperText?: string;
  optional?: boolean;
  minimumDate?: Date;
};
