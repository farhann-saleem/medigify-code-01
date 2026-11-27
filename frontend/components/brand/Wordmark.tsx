/** MEDIGIFY wordmark: condensed caps with a small registered-style dot. Size via text-* class. */
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-start font-display font-bold uppercase leading-none tracking-tight text-text-primary ${className}`}>
      Medigify
      <span aria-hidden className="ml-0.5 mt-[0.12em] h-[0.22em] w-[0.22em] rounded-full border-[1.5px] border-current" />
    </span>
  );
}
