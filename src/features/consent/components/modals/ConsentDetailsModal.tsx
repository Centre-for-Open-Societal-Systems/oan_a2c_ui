import { useTranslations } from 'next-intl';
import { Portal } from '@/components/Portal';
import { RegistryDataView } from '@/components/registry/RegistryDataView';
import type { RegistryView } from '@/types/registry-view';
import { CheckCircle2, X } from 'lucide-react';

interface ConsentDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestedDataFields?: { field_name: string; field_value: string }[] | undefined;
  purpose?: string | undefined;
  validityFrom?: string | undefined;
  validityTo?: string | undefined;
  registryView?: RegistryView | null | undefined;
}

export function ConsentDetailsModal({
  isOpen,
  onClose,
  requestedDataFields,
  purpose,
  validityFrom,
  validityTo,
  registryView,
}: ConsentDetailsModalProps) {
  const tc = useTranslations('consent');
  if (!isOpen) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-sm p-4">
      <div className={`relative flex flex-col bg-white rounded-[10px] w-full max-h-[90vh] overflow-hidden shadow-2xl ${registryView?.registries?.length ? 'max-w-[900px]' : 'max-w-[605px]'}`}>

        {/* Header */}
        <div className="flex flex-row justify-between items-center px-6 h-[77px] border-b border-[#E5E7EB] shrink-0">
          <div>
            <h2 className="font-roboto font-bold text-[20px] leading-7 text-[#111827] m-0">
              {tc('details')}
            </h2>
            {validityFrom && validityTo && (
              <p className="text-xs text-gray-500 mt-0.5">
                {tc('validFromTo', { from: validityFrom, to: validityTo })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tc('close')}
            className="flex items-center justify-center w-8 h-8 rounded hover:bg-gray-100 transition-colors"
          >
            <X size={20} className="text-[#0A0A0A]" />
          </button>
        </div>

        {/* Body Container */}
        <div className="flex flex-col px-6 pt-6 gap-4 pb-8 overflow-y-auto">
          {purpose && (
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 text-xs text-gray-700">
              <span className="font-semibold text-gray-500 uppercase tracking-wider block text-[10px] mb-0.5">
                {tc('purpose')}
              </span>
              <span className="break-words [overflow-wrap:anywhere]">{purpose}</span>
            </div>
          )}

          <p className="font-inter font-medium text-[15px] leading-5 text-[#111827] mb-2">
            {tc('dataShared')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(requestedDataFields || []).map((item) => (
              <div
                key={item.field_name}
                className="flex items-center p-4 gap-3 min-w-0 bg-[#F0FDFA] border border-[#A7F3D0] rounded-lg"
              >
                <CheckCircle2 size={24} className="text-[#10B981] shrink-0" fill="#10B981" color="white" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere] font-inter font-medium text-[15px] text-[#374151]">
                  {item.field_name}
                </span>
              </div>
            ))}
          </div>

          {registryView?.registries?.length ? (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="font-inter font-medium text-[15px] leading-5 text-[#111827] mb-4">
                {tc('dataReceived')}
              </p>
              <RegistryDataView view={registryView} bare />
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[#E5E7EB] px-6 py-3 shrink-0 bg-gray-50/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            {tc('close')}
          </button>
        </div>

      </div>
    </div>
  );

  return <Portal>{modalContent}</Portal>;
}
