'use client';

import {
  ConsentFinalizationSection,
  ConsentManagementSection,
  clearConsentState,
} from '@/features/consent';
import { clearFarmerState, setFarmerId } from '@/features/new-lead';
// eslint-disable-next-line boundaries/dependencies -- same read the consent section makes of the signed-in farmer
import { selectUser } from '@/features/auth/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';

/**
 * The consent step of the farmer's own loan application.
 *
 * Deliberately thin: the consent flow is not reimplemented here. It is the same
 * pair of sections the Development Agent drives from `/leads/[id]`, hitting the
 * same request_otp -> verify_otp -> submit_consent endpoints against the same
 * Redux slice. 
 */
export default function ConsentManagement() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const ownFaydaId = user?.kind === 'farmer' ? user.faydaId?.trim() || null : null;

  useEffect(() => {
    // Consent state is global (one `consent` slice shared with the agent flow), so
    // clear anything a previous visit left behind before adopting this flow —
    // ensuring each loan application requires a fresh consent transaction.
    dispatch(clearConsentState());
    dispatch(clearFarmerState());
    // The farmer's own Fayda ID is not left over from a previous visit — it is
    // theirs — so put it back, or every reader of the farmer slice (the consent
    // section and the finalisation summary) would see it blank.
    if (ownFaydaId) dispatch(setFarmerId(ownFaydaId));
  }, [dispatch, ownFaydaId]);

  return (
    <>
      <ConsentManagementSection audience="farmer" />
      <ConsentFinalizationSection audience="farmer" />
    </>
  );
}
