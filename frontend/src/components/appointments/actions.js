import {
  acceptProposal,
  cancelAppointment,
  confirmAppointment,
  declineAppointment,
  markNoShow,
  withdrawAppointment,
} from "../../api/booking";
import { formatWhen } from "./appointments.js";

/** Confirm-dialog copy and the API call for each one-step action. `run(appointment, note, slot)`. */
export const ACTIONS = {
  withdraw: {
    title: "Withdraw this request?",
    description: () => "The professor is told you withdrew. You can book another time whenever you like.",
    submitLabel: "Withdraw request",
    cancelLabel: "Keep request",
    destructive: true,
    noteLabel: "Note to the professor (optional)",
    done: "Request withdrawn",
    run: (a, note) => withdrawAppointment(a.id, note),
  },
  cancel: {
    title: "Cancel this appointment?",
    description: (a) => `${formatWhen(a.start_at)} will be freed up and the other person is notified.`,
    submitLabel: "Cancel appointment",
    cancelLabel: "Keep appointment",
    destructive: true,
    noteLabel: "Reason (optional)",
    done: "Appointment cancelled",
    run: (a, note) => cancelAppointment(a.id, note),
  },
  confirm: {
    title: "Accept this request?",
    description: (a) => `${a.student_name || "The student"} is notified and ${formatWhen(a.start_at)} is booked.`,
    submitLabel: "Accept request",
    noteLabel: "Note to the student (optional)",
    done: "Appointment confirmed",
    run: (a, note) => confirmAppointment(a.id, note),
  },
  decline: {
    title: "Decline this request?",
    description: () => "The student is notified. To suggest another time instead, choose Propose new time.",
    submitLabel: "Decline request",
    cancelLabel: "Go back",
    destructive: true,
    noteLabel: "Reason (optional)",
    done: "Request declined",
    run: (a, note) => declineAppointment(a.id, note),
  },
  noShow: {
    title: "Mark as a no-show?",
    description: () => "Use this when the student didn’t come to the meeting. It stays on their record.",
    submitLabel: "Mark as no-show",
    cancelLabel: "Go back",
    destructive: true,
    done: "Marked as a no-show",
    run: (a) => markNoShow(a.id),
  },
  accept: {
    title: "Accept this time?",
    description: (a, slot) => `Your appointment with ${a.professor_name || "the professor"} is confirmed for ${formatWhen(slot)}.`,
    submitLabel: "Accept time",
    done: "Time accepted. Your appointment is confirmed.",
    run: (a, _note, slot) => acceptProposal(a.id, slot),
  },
};
