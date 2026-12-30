import { useTranslations } from 'next-intl';
import { Portal } from '@/components/Portal';
import { logger } from '@/lib/logger';
import { useModalA11y } from '@/hooks/useModalA11y';
import { Loader2, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AgentSource, AssignableAgentAPI, newLeadService } from '../../api/newLead.service';

export interface AssignableUser {
  id: string;
  name: string;
  email: string;
  region: string;
  kind: AgentSource;
}

const SOURCE_LABELS: Record<AgentSource, string> = {
  bank_agent: 'Bank agents',
  da: 'DA agents',
};

function toAssignableUser(u: AssignableAgentAPI): AssignableUser {
  return { id: u.agent_id, name: u.full_name, email: u.email, region: u.region, kind: u.kind };
}

interface AssignOwnerModalProps {
  isOpen: boolean;
  leadId: string;
  onClose: () => void;
  currentOwnerName: string;
  onAssign: (user: AssignableUser) => void;
}

export default function AssignOwnerModal({
  isOpen,
  leadId,
  onClose,
  currentOwnerName,
  onAssign,
}: AssignOwnerModalProps) {
  const tx = useTranslations('app');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<AssignableUser | null>(null);
  const [users, setUsers] = useState<AssignableUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [nextStart, setNextStart] = useState<number | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // Bumped by every new search, so a late "load more" cannot append to another list.
  const listVersion = useRef(0);
  // A bank login picks between its own agents and DA agents; any other login sees DA agents only.
  const [sources, setSources] = useState<AgentSource[]>([]);
  const [source, setSource] = useState<AgentSource | undefined>(undefined);
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, onClose);

  // Body scroll lock is handled by useModalA11y (ref-counted so a stacked
  // modal underneath this one isn't unlocked prematurely).

  // Fetching, loading state, and error handling are managed locally here (outside of Redux)
  // because the assignable users list is transient UI state specific to this modal.
  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    listVersion.current += 1;

    const fetchUsers = async () => {
      setIsLoading(true);
      try {
        const result = await newLeadService.getAssignableAgents(leadId, source, searchQuery);
        if (active) {
          setSources(result.sources);
          setUsers(result.agents.map(toAssignableUser));
          setNextStart(result.nextStart);
          setIsLoadingMore(false);
        }
      } catch (err) {
        logger.error('Failed to fetch assignable users', err);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    // Prevent excessive API calls for every keystroke by adding a debounce delay
    const delay = setTimeout(() => {
      fetchUsers();
    }, 300);

    return () => {
      active = false;
      clearTimeout(delay);
    };
  }, [searchQuery, isOpen, leadId, source]);

  if (!isOpen) return null;

  const loadMore = async () => {
    if (nextStart === null || isLoadingMore) return;
    const version = listVersion.current;
    setIsLoadingMore(true);
    try {
      const result = await newLeadService.getAssignableAgents(leadId, source, searchQuery, nextStart);
      if (version !== listVersion.current) return;
      setUsers((current) => [...current, ...result.agents.map(toAssignableUser)]);
      setNextStart(result.nextStart);
    } catch (err) {
      logger.error('Failed to fetch assignable users', err);
    } finally {
      if (version === listVersion.current) setIsLoadingMore(false);
    }
  };

  const handleAssign = () => {
    if (selectedUser) {
      onAssign(selectedUser);
    }
  };

  return (
    <Portal>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        {/* Modal Container */}
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-owner-modal-title"
          tabIndex={-1}
          className="flex flex-col items-start p-0 w-[95%] sm:w-[448px] h-auto bg-white rounded-[10px] shadow-xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >

          {/* Header */}
          <div className="box-border flex flex-row justify-between items-center p-6 w-full h-[77px] border-b border-line">
            <h2 id="assign-owner-modal-title" className="w-full font-inter font-semibold text-[18px] leading-[28px] tracking-[-0.439453px] text-ink">
              {tx('assignOwner')}
            </h2>
            <button
              onClick={onClose}
              className="flex flex-col items-start p-[4px_4px_0px] w-[28px] h-[28px] rounded-[4px] hover:bg-gray-100 transition-colors"
            >
              <X size={20} color="var(--color-ink)" strokeWidth={1.66667} />
            </button>
          </div>

          {/* Body */}
          <div className="flex flex-col items-start p-[24px_24px_0px] gap-[16px] w-full h-auto pb-4">

            {/* Current Owner Section */}
            <div className="flex flex-col items-start p-0 gap-[8px] w-full h-auto">
              <label className="w-full h-[20px] font-inter font-medium text-[14px] leading-[20px] tracking-[-0.150391px] text-legacy-364153">
                {tx('currentOwner')}
              </label>
              <div className="flex flex-row items-center p-[4px_16px] w-full h-[36px] min-w-0 bg-page rounded-[8px]">
                <span className="min-w-0 truncate font-inter font-medium text-[14px] leading-[20px] tracking-[-0.150391px] text-ink" title={currentOwnerName}>
                  {currentOwnerName}
                </span>
              </div>
            </div>

            {/* Source toggle: only a bank login has two kinds of agent to pick from */}
            {sources.length > 1 && (
              <div role="tablist" className="flex flex-row gap-[8px] w-full">
                {sources.map((s) => {
                  const active = (source ?? sources[0]) === s;
                  return (
                    <button
                      key={s}
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSource(s);
                        setSelectedUser(null);
                      }}
                      className={`flex-1 h-[36px] rounded-[8px] font-inter font-medium text-[14px] border transition-colors ${active
                        ? 'bg-brand-green/5 border-brand-green text-brand-green'
                        : 'bg-white border-line text-legacy-364153 hover:bg-gray-50'
                        }`}
                    >
                      {SOURCE_LABELS[s]}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search Input Section */}
            <div className="flex flex-col items-start p-0 gap-[8px] w-full h-auto">
              <label className="w-full h-[20px] font-inter font-medium text-[14px] leading-[20px] tracking-[-0.150391px] text-legacy-364153">
                {tx('searchUsers')}
              </label>
              <div className="relative w-full h-[42px]">
                <div className="absolute left-[12px] top-[13px] w-[16px] h-[16px]">
                  <Search size={16} color="var(--color-legacy-99a1af)" strokeWidth={1.33333} />
                </div>
                <input
                  type="text"
                  placeholder={tx('searchByNameOrRole')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="box-border flex flex-row items-center p-[8px_12px_8px_40px] absolute w-full h-[42px] left-0 top-0 border border-legacy-d1d5dc rounded-[10px] outline-none focus:border-legacy-2b7fff font-inter font-normal text-[16px] leading-[19px] tracking-[-0.3125px] text-ink placeholder:text-[rgba(10,10,10,0.5)]"
                />
              </div>
            </div>

            {/* Users List Section */}
            <div className="flex flex-col items-start p-0 gap-[8px] w-full h-[284px]">
              <label className="w-full h-[20px] font-inter font-medium text-[14px] leading-[20px] tracking-[-0.150391px] text-legacy-364153">
                {tx('changeAssignmentTo')}
              </label>
              <div className="flex flex-col items-start gap-[8px] w-full h-[256px] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {isLoading ? (
                  <div className="flex flex-row items-center justify-center w-full py-12 gap-2 text-ink-soft">
                    <Loader2 className="animate-spin" size={18} />
                    <span className="font-inter font-normal text-sm">{tx('searchingUsers')}</span>
                  </div>
                ) : users.length === 0 && nextStart === null ? (
                  <div className="flex flex-row items-center justify-center w-full py-12 text-ink-soft">
                    <span className="font-inter font-normal text-sm">{tx('noUsersFound')}</span>
                  </div>
                ) : (
                  <>
                  {users.map((user) => {
                    const isSelected = selectedUser?.id === user.id;

                    return (
                      <button
                        key={user.id}
                        onClick={() => setSelectedUser(user)}
                        className={`box-border flex flex-row items-center p-[12px] gap-[12px] w-full h-[54px] rounded-[10px] transition-colors shrink-0 ${isSelected
                          ? 'bg-brand-green/5 border border-brand-green'
                          : 'bg-white border border-line hover:bg-gray-50'
                          }`}
                      >
                        <div className="flex flex-row items-center p-0 w-full min-w-0 h-[28px]">
                          <span className="min-w-0 truncate font-inter font-medium text-[14px] leading-[20px] tracking-[-0.150391px] text-ink" title={user.name}>
                            {user.name}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {nextStart !== null && (
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={isLoadingMore}
                      className="flex flex-row items-center justify-center gap-2 w-full py-2 shrink-0 rounded-[10px] text-[14px] font-medium text-brand-green hover:bg-gray-50 disabled:opacity-50"
                    >
                      {isLoadingMore && <Loader2 className="animate-spin" size={16} />}
                      {tx('loadMoreAgents')}
                    </button>
                  )}
                  </>
                )}
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="box-border flex flex-row justify-end items-center p-[24px] gap-[12px] w-full h-[87px] border-t border-line bg-white">
            <div className="flex flex-row items-center p-0 gap-[12px] w-[224.86px] h-[40px] ml-auto">
              <button
                onClick={onClose}
                className="box-border flex flex-col justify-center items-center p-[8px_16px] w-[76.86px] h-[40px] bg-[rgba(255,255,255,0.002)] border border-legacy-d4d4d4 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-[8px] hover:bg-gray-50 transition-colors"
              >
                <span className="w-[42.86px] h-[20px] font-roboto font-medium text-[14px] leading-[20px] flex items-center text-center text-ink">
                  {tx('cancel')}
                </span>
              </button>

              <button
                onClick={handleAssign}
                disabled={!selectedUser}
                className="flex flex-row items-center p-[10px_24px] gap-[8px] w-[136px] h-[40px] bg-brand-green rounded-[8px] relative overflow-hidden transition-colors hover:bg-brand-green-dark disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="absolute left-0 right-[0.17px] top-0 bottom-0 bg-[rgba(255,255,255,0.002)] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1),_0px_2px_4px_-2px_rgba(0,0,0,0.1)] rounded-[8px] z-0" />
                <span className="w-[88px] h-[20px] font-roboto font-semibold text-[14px] leading-[20px] flex items-center justify-center text-center text-white z-10">
                  {tx('assignOwner')}
                </span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </Portal>
  );
}
