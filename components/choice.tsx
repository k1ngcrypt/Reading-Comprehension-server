'use client';

interface ChoiceProps {
  name: string;
  options: string[];
  selected: string | null;
  onSelect: (name: string, value: string) => void;
  submitted: boolean;
}

export default function Choice({ name, options, selected, onSelect, submitted }: ChoiceProps) {
  return (
    <span className="inline-flex flex-wrap gap-2 items-center align-middle mx-1">
      {options.map((option) => {
        const isSelected = option === selected;
        return (
          <label
            key={option}
            className={`inline-flex items-center gap-1 ${submitted ? 'cursor-default' : 'cursor-pointer hover:text-blue-600'} transition-colors ${isSelected && submitted ? 'text-blue-600 font-semibold' : ''}`}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={isSelected}
              disabled={submitted}
              onChange={() => onSelect(name, option)}
              className="w-3 h-3 accent-blue-600"
            />
            <span className={`text-sm font-medium ${isSelected && submitted ? 'text-blue-600' : 'text-gray-700'}`}>{option}</span>
          </label>
        );
      })}
    </span>
  );
}
