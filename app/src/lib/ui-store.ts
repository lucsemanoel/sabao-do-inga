import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { create } from 'zustand';

type Confirm = {
  title: string; message: string; action: string; danger?: boolean; onConfirm: () => void;
  /** Outra saída, em vermelho, embaixo da principal. */
  other?: { action: string; onPress: () => void };
};
type Toast = { id: number; message: string; undo?: () => void };

export const useUi = create<{
  receiveCard: string | null;
  postponeCard: string | null;
  payment: { cardId: string; paymentId: string } | null;
  message: { cardId?: string; customerId: string } | null;
  confirm: Confirm | null;
  toast: Toast | null;
  /** Endereço da cópia em que a pessoa tocou fora do app. */
  openedCopy: string | null;
}>(() => ({ receiveCard: null, postponeCard: null, payment: null, message: null, confirm: null, toast: null, openedCopy: null }));

export const openReceive = (cardId: string) => useUi.setState({ receiveCard: cardId });
export const openPostpone = (cardId: string) => useUi.setState({ postponeCard: cardId });
export const openPayment = (cardId: string, paymentId: string) => useUi.setState({ payment: { cardId, paymentId } });
export const askConfirm = (confirm: Confirm) => useUi.setState({ confirm });

let toastId = 0;
export const showToast = (message: string, undo?: () => void) =>
  useUi.setState({ toast: { id: ++toastId, message, undo } });

const native = Platform.OS !== 'web';
export const buzz = {
  tap: () => void (native && Haptics.selectionAsync()),
  success: () => void (native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
