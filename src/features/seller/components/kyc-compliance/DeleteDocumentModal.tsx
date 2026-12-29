'use client';
import { useTranslations } from 'next-intl';
import { Portal } from '@/components/Portal';
import { useModalA11y } from '@/hooks/useModalA11y';
import { Trash2 } from 'lucide-react';
import { useId } from 'react';

interface DeleteDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  fileName: string | null;
}

export function DeleteDocumentModal({ isOpen, onClose, onConfirm, fileName }: DeleteDocumentModalProps) {
  const tx = useTranslations('app');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, onClose);
  const titleId = useId();

  if (!isOpen) return null;

  return (
    <Portal>
      <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-white rounded-[24px] shadow-xl w-full max-w-[570px] flex flex-col p-8 text-center animate-in zoom-in-95 duration-200"
      >

        {/* Icon */}
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 bg-danger-wash-strong rounded-full opacity-50 animate-ping"></div>
          <div className="relative w-full h-full bg-danger-wash rounded-full flex items-center justify-center shadow-sm border-[6px] border-danger-wash-strong transform transition-transform hover:scale-110 duration-300">
            <Trash2 className="w-10 h-10 text-danger animate-pulse" />
          </div>
        </div>

        {/* Text */}
        <h2 id={titleId} className="text-[22px] font-bold text-ink mb-3">
          {tx('deleteDocument')}
        </h2>
        <p className="text-[15px] text-muted leading-relaxed mb-8 px-2">
          {tx('areYouSureYouWantToPermanently')} <br />
          <span className="font-bold text-ink-mid">&quot;{fileName}&quot;</span>?<br />
          {tx('thisActionCannotBeUndoneAndYou')}
        </p>

        {/* Buttons */}
        <div className="flex items-center space-x-3 w-full">
          <button 
            onClick={onClose} 
            className="flex-1 py-3.5 border border-line rounded-2xl text-[15px] font-bold text-ink-mid hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {tx('cancel')}
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 py-3.5 bg-danger hover:bg-danger text-white rounded-2xl text-[15px] font-bold transition-colors flex items-center justify-center space-x-2 disabled:opacity-80 disabled:cursor-not-allowed shadow-sm shadow-red-200"
          >
            <Trash2 size={18} />
            <span>{tx('yesRemove')}</span>
          </button>
        </div>

      </div>
    </div>
    </Portal>
  );
}
