import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export async function pulseGoal(): Promise<void> {
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([20, 40, 35]);
    }
  }
}

export async function pulseTrap(): Promise<void> {
  try {
    await Haptics.notification({ type: NotificationType.Error });
  } catch {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([55, 30, 55]);
    }
  }
}

export async function pulseTap(): Promise<void> {
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(12);
    }
  }
}
