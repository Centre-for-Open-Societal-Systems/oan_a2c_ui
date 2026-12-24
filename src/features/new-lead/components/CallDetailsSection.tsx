import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { PhoneCall } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { fetchCallDetailsThunk, selectCallDetails } from '../store/newLeadSlice';

export function CallDetailsSection() {
  const known = useKnownText();
  const tx = useTranslations('app');
  const callDetails = useAppSelector(selectCallDetails);
  const dispatch = useAppDispatch();
  const params = useParams();
  const leadId = params?.id as string;

  useEffect(() => {
    if (leadId) {
      dispatch(fetchCallDetailsThunk(leadId));
    }
  }, [dispatch, leadId]);

  return (
    <section className="flex flex-col items-center pb-6 gap-6 w-full bg-white border border-[#F1F3F4] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl">
      <div className="flex flex-row items-center p-5 px-6 w-full border-b border-[#F1F3F4]">
        <h2 className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-[#232F34]">
          <PhoneCall size={20} className="text-[#6B7280]" />
          {tx('callDetails')}
        </h2>
      </div>

      <div className="flex flex-col items-start px-4 sm:px-6 w-full overflow-hidden">
        <div className="w-full overflow-x-auto">
          <div className="min-w-[640px] w-full">
            <div className="w-full bg-[#EEF4FB]/50 border-b border-[#D4D4D4] flex flex-row ">
              <div className="p-3 px-4 flex-1">
                <span className="font-inter font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">{tx('callStatus')}</span>
              </div>
              <div className="p-3 px-4 flex-1">
                <span className="font-inter font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">{tx('callTiming')}</span>
              </div>
              <div className="p-3 px-4 flex-[2]">
                <span className="font-inter font-semibold text-sm leading-4 tracking-wide text-[#4F4F58]">{tx('voiceRecording')}</span>
              </div>
            </div>

            <div className="flex flex-col w-full">
              {callDetails.map((call) => (
                <div key={call.id} className="flex flex-row w-full border-b border-[#D4D4D4]/50 hover:bg-slate-50 transition-colors">
                  <div className="p-2 px-4 flex-1 flex flex-col justify-center items-start">
                    {call.status === 'Missed Call' ? (
                      <div className="inline-flex items-center px-2.5 py-1 gap-1.5 bg-[#FFEFEF] border border-[#FDD3D3] rounded-md">
                        <span className="font-inter font-medium text-xs leading-4 text-[#FF0000]">
                          {known(call.status)}
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center px-2.5 py-1 gap-1.5 bg-gray-100 border border-gray-200 rounded-md">
                        <span className="font-inter font-medium text-xs leading-4 text-gray-700">
                          {known(call.status)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-2 px-4 flex-1 flex flex-col justify-center items-start">
                    <span className="font-inter font-normal text-sm leading-5 text-[#232F34]">
                      {call.timing}
                    </span>
                  </div>
                  <div className="p-2 px-4 flex-[2] flex flex-col justify-center items-start">
                    {call.voiceNoteUrl ? (
                      <audio controls preload="none" src={call.voiceNoteUrl} aria-label={tx('voiceRecordingAt', { time: String(call.timing) })} className="h-9 w-full max-w-[320px]" />
                    ) : (
                      <span className="font-inter text-sm text-[#6B7280]">—</span>
                    )}
                  </div>
                </div>
              ))}
              {callDetails.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 w-full animate-in fade-in zoom-in duration-500">
                  <div className="bg-[#EFF6FF] rounded-full p-4 mb-3 border border-[#DBEAFE] shadow-sm">
                    <PhoneCall size={32} className="text-[#3B82F6] animate-bounce" />
                  </div>
                  <h3 className="text-[#232F34] font-semibold text-[15px]">{tx('noCallHistoryFound')}</h3>
                  <p className="text-[#6B7280] text-[13px] mt-1">{tx('anyRecordedCallsWillBeListedHere')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
