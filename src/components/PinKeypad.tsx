import { Delete, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PinKeypadProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label: string;
}

const digits = [
  { digit: "1", letters: "" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
];

const digitClassName = "group h-14 w-full touch-manipulation flex-col gap-0 rounded-2xl border border-hk-100 bg-hk-50 p-0 text-hk-700 tabular-nums hover:bg-hk-100 hover:text-hk-700 focus-visible:ring-hk-600 active:bg-hk-700 active:text-white motion-safe:transition-colors motion-safe:duration-150";

export default function PinKeypad({ value, onChange, disabled = false, label }: PinKeypadProps) {
  const addDigit = (digit: string) => {
    if (!disabled && value.length < 4) onChange(value + digit);
  };

  return (
    <div role="group" aria-label={label} tabIndex={disabled ? -1 : 0}
      className="rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-hk-600 focus-visible:ring-offset-4"
      onKeyDown={event => {
        if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
        if (/^\d$/.test(event.key)) { event.preventDefault(); addDigit(event.key); }
        if (event.key === "Backspace") { event.preventDefault(); onChange(value.slice(0, -1)); }
        if (event.key === "Delete") { event.preventDefault(); onChange(""); }
      }}>
      <p className="text-center text-sm font-normal text-slate-600">{label}</p>
      <div className="mb-5 mt-3 flex justify-center gap-3" role="status" aria-label={`${value.length} chiffres saisis sur 4`}>
        {[0, 1, 2, 3].map(index => (
          <span key={index} aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-all duration-200 motion-reduce:transition-none ${index < value.length ? "border-hk-600 bg-hk-600" : "border-hk-200 bg-white"}`}>
            <span className={`rounded-full transition-all duration-200 motion-reduce:transition-none ${index < value.length ? "h-2.5 w-2.5 scale-100 bg-white" : "h-1.5 w-1.5 scale-75 bg-hk-200"}`} />
          </span>
        ))}
      </div>
      <div className="mx-auto grid w-full max-w-[292px] grid-cols-3 gap-2">
        {digits.map(({ digit, letters }) => (
          <Button key={digit} type="button" variant="ghost" disabled={disabled || value.length === 4}
            onClick={() => addDigit(digit)} aria-label={`Chiffre ${digit}`} className={digitClassName}>
            <span className="text-2xl font-semibold leading-none">{digit}</span>
            <span aria-hidden="true" className="mt-1 h-3 text-[9px] font-normal text-slate-600 group-active:text-white/70">{letters}</span>
          </Button>
        ))}
        <Button type="button" variant="ghost" disabled={disabled || !value.length} onClick={() => onChange("")}
          className="h-14 w-full rounded-2xl p-0 text-hk-600 transition-all hover:bg-white/70 hover:text-hk-700 active:scale-90" aria-label="Effacer tout le code"><RotateCcw className="h-5 w-5" strokeWidth={1.5} /></Button>
        <Button type="button" variant="ghost" disabled={disabled || value.length === 4} onClick={() => addDigit("0")}
          className={digitClassName} aria-label="Chiffre 0"><span className="text-2xl font-semibold leading-none">0</span><span aria-hidden="true" className="mt-1 h-3 text-[9px] text-slate-600 group-active:text-white/70">+</span></Button>
        <Button type="button" variant="ghost" disabled={disabled || !value.length} onClick={() => onChange(value.slice(0, -1))}
          className="h-14 w-full rounded-2xl p-0 text-hk-600 transition-all hover:bg-white/70 hover:text-hk-700 active:scale-90" aria-label="Effacer le dernier chiffre"><Delete className="h-6 w-6" strokeWidth={1.5} /></Button>
      </div>
    </div>
  );
}
