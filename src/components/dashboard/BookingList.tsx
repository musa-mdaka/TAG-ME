import { useState } from 'react';
import { Booking, BookingStatus, Review } from '../../types/marketplace';

const RESCHEDULE_SLOTS = ['08:00', '09:00', '09:30', '11:00', '12:00', '13:00', '14:30', '16:00', '17:30'];

interface BookingListProps {
  role: 'customer' | 'provider';
  bookings: Booking[];
  reviews?: Review[];
  onUpdateStatus: (
    booking: Booking,
    status: BookingStatus,
    reschedule?: { dateStr: string; timeSlot: string }
  ) => Promise<void>;
  onLeaveReview?: (booking: Booking) => void;
}

export function BookingList({
  role,
  bookings,
  reviews = [],
  onUpdateStatus,
  onLeaveReview,
}: BookingListProps) {
  const [rescheduleId, setRescheduleId] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('09:30');
  const [busyId, setBusyId] = useState('');

  if (bookings.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5EAF0]">
        <p className="p-8 text-sm text-[#5B6B82]">No booking requests yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
      {bookings.map((b) => {
        const alreadyReviewed = reviews.some((r) => r.bookingId === b.bookingId);
        const isRescheduling = rescheduleId === b.bookingId;
        const canCancelCustomer =
          b.status === 'requested' || b.status === 'confirmed' || b.status === 'rescheduled';

        return (
          <div key={b.bookingId} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#172337]">
                  {b.serviceTitle}
                </h3>
                <p className="text-xs text-[#5B6B82]">
                  {role === 'customer' ? b.providerName : b.customerName} ·{' '}
                  <span className="font-mono tabular-nums">
                    {b.dateStr} {b.timeSlot}
                  </span>{' '}
                  ({b.timezone})
                </p>
                <p className="mt-1 text-xs font-semibold capitalize text-[#0F766E]">
                  Status: {b.status.replace('_', ' ')}
                </p>
                {b.notes && <p className="mt-1 text-xs text-[#172337]">{b.notes}</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                {role === 'customer' && canCancelCustomer && (
                  <button
                    type="button"
                    disabled={busyId === b.bookingId}
                    onClick={async () => {
                      setBusyId(b.bookingId);
                      try {
                        await onUpdateStatus(b, 'cancelled');
                      } finally {
                        setBusyId('');
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#D9534F] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}

                {role === 'customer' &&
                  b.status === 'completed' &&
                  !alreadyReviewed &&
                  onLeaveReview && (
                    <button
                      type="button"
                      onClick={() => onLeaveReview(b)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#162D50] text-white text-xs font-semibold cursor-pointer"
                    >
                      Leave Review
                    </button>
                  )}

                {role === 'provider' && b.status === 'requested' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === b.bookingId}
                      onClick={async () => {
                        setBusyId(b.bookingId);
                        try {
                          await onUpdateStatus(b, 'confirmed');
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#21865A] text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Slot
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleId(isRescheduling ? '' : b.bookingId);
                        setNewDate(b.dateStr);
                        setNewSlot(b.timeSlot);
                      }}
                      className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#162D50] cursor-pointer"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.bookingId}
                      onClick={async () => {
                        setBusyId(b.bookingId);
                        try {
                          await onUpdateStatus(b, 'cancelled');
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#D9534F] cursor-pointer"
                    >
                      Decline
                    </button>
                  </>
                )}

                {role === 'provider' &&
                  (b.status === 'confirmed' || b.status === 'rescheduled') && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === b.bookingId}
                        onClick={async () => {
                          setBusyId(b.bookingId);
                          try {
                            await onUpdateStatus(b, 'completed');
                          } finally {
                            setBusyId('');
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#162D50] text-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleId(isRescheduling ? '' : b.bookingId);
                          setNewDate(b.dateStr);
                          setNewSlot(b.timeSlot);
                        }}
                        className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#162D50] cursor-pointer"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b.bookingId}
                        onClick={async () => {
                          setBusyId(b.bookingId);
                          try {
                            await onUpdateStatus(b, 'no_show');
                          } finally {
                            setBusyId('');
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#5B6B82] cursor-pointer"
                      >
                        No-Show
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b.bookingId}
                        onClick={async () => {
                          setBusyId(b.bookingId);
                          try {
                            await onUpdateStatus(b, 'cancelled');
                          } finally {
                            setBusyId('');
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#D9534F] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
              </div>
            </div>

            {isRescheduling && role === 'provider' && (
              <div className="rounded-lg bg-[#F7F9FC] border border-[#E5EAF0] p-3.5 flex flex-wrap items-center gap-3">
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] bg-white text-xs font-mono"
                />
                <select
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] bg-white text-xs font-mono"
                >
                  {RESCHEDULE_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyId === b.bookingId || !newDate}
                  onClick={async () => {
                    setBusyId(b.bookingId);
                    try {
                      await onUpdateStatus(b, 'rescheduled', {
                        dateStr: newDate,
                        timeSlot: newSlot,
                      });
                      setRescheduleId('');
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-semibold cursor-pointer"
                >
                  Save New Slot
                </button>
                <button
                  type="button"
                  onClick={() => setRescheduleId('')}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
