import React, { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { themeBackground } from "./themeColors";
import { Button, C, S, Txt } from "./ui";

type ConfirmRequest = {
  title: string;
  message: string;
  /** Names the action itself, such as "Remove Tom", so the choice is clear without the title. */
  confirmLabel: string;
  cancelLabel?: string;
};

type PendingRequest = ConfirmRequest & { answer: (confirmed: boolean) => void };

let present: ((request: PendingRequest) => void) | null = null;

/** Resolves true only when the person chooses the confirming button. */
export function confirmAction(request: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    if (present) present({ ...request, answer: resolve });
    else resolve(false);
  });
}

/** Mount once at the app root. `Alert.alert` does nothing on the web, so the app draws its own dialog. */
export function ConfirmHost() {
  const [pending, setPending] = useState<PendingRequest | null>(null);

  useEffect(() => {
    present = (request) =>
      setPending((current) => {
        current?.answer(false);
        return request;
      });
    return () => {
      present = null;
    };
  }, []);

  if (!pending) return null;

  function close(confirmed: boolean) {
    pending?.answer(confirmed);
    setPending(null);
  }

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close(false)}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          backgroundColor: "#18163C80",
        }}
      >
        <View
          accessibilityViewIsModal
          style={[S.card, { width: "100%", maxWidth: 400, gap: 14 }]}
        >
          <Text accessibilityRole="header" style={S.h2}>
            {pending.title}
          </Text>
          <Txt style={{ fontSize: 15 }}>{pending.message}</Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={pending.confirmLabel}
            onPress={() => close(true)}
            style={({ pressed }) => ({
              minHeight: 54,
              borderRadius: 27,
              paddingHorizontal: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: themeBackground(C.redBg),
              borderWidth: 1,
              borderColor: C.rose,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text style={[S.h3, { fontSize: 14, color: C.rose, textAlign: "center" }]}>
              {pending.confirmLabel}
            </Text>
          </Pressable>
          <Button title={pending.cancelLabel ?? "Go back"} onPress={() => close(false)} />
        </View>
      </View>
    </Modal>
  );
}
