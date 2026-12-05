import type { ReactNode } from "react";
import { SparklesIcon } from "lucide-react";
import "./Syna.css";

// Syna, the site's AI assistant: her avatar, a chat bubble and "typing…".
// Shared by the website check's AI summary and the chatbot page.
export function SynaAvatar({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-linear-135 from-(--color-secondary-warm) via-(--accent) to-violet-500 text-[#140814] shadow-[0_0_18px_rgb(255_0_127/0.45)] ${
        small ? "size-7" : "size-11"
      }`}
      aria-hidden="true"
    >
      <SparklesIcon className={small ? "size-3.5" : "size-5"} />
    </span>
  );
}

// photo: a picture she sends after a message, a moment later.
export function SynaBubble({
  children,
  first = false,
  photo = false,
}: {
  children: ReactNode;
  first?: boolean;
  photo?: boolean;
}) {
  return (
    <div className={`flex items-end gap-2.5 ${photo ? "syna-in-late" : "syna-in"}`}>
      <span className="hidden w-7 shrink-0 sm:block">{first ? <SynaAvatar small /> : null}</span>
      <div
        className={`max-w-full min-w-0 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] text-[0.95rem] leading-7 text-pretty text-white/88 sm:max-w-[85%] ${
          photo ? "p-1.5" : "px-4 py-3"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function SynaTyping({ label }: { label?: string }) {
  return (
    <div className="syna-in flex items-end gap-2.5" aria-hidden={label ? undefined : true}>
      <span className="hidden w-7 shrink-0 sm:block">
        <SynaAvatar small />
      </span>
      <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-3">
        <span className="flex gap-1">
          <span className="syna-dot" />
          <span className="syna-dot [animation-delay:0.15s]" />
          <span className="syna-dot [animation-delay:0.3s]" />
        </span>
        {label ? <span className="text-sm text-white/65">{label}</span> : null}
      </div>
    </div>
  );
}

// The visitor's own message, on the right.
export function SynaUserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="syna-in flex justify-end">
      <div className="max-w-[85%] min-w-0 rounded-2xl rounded-br-md bg-linear-135 from-(--color-secondary-warm)/90 to-(--accent)/90 px-4 py-2.5 text-[0.95rem] leading-7 break-words whitespace-pre-line text-[#140814]">
        {children}
      </div>
    </div>
  );
}
