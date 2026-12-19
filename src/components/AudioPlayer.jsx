import { Volume2 } from 'lucide-react';

export default function AudioPlayer({ audioUrl, label = 'In Her Own Voice' }) {
  if (!audioUrl) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-[#EAD8C0] bg-[#F5ECE0]/70 px-4 py-3 text-sm text-[#5C4539]">
        <Volume2 className="h-4 w-4 shrink-0 text-[#78866B]" />
        <span>
          No audio is attached to this sample recipe. Record or upload a voice note in{' '}
          <span className="font-medium text-[#38251C]">Record a Memory</span> to listen back.
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#EAD8C0] bg-[#F5ECE0] p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-[#78866B]">
        <Volume2 className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <audio controls src={audioUrl} className="w-full" />
    </div>
  );
}
