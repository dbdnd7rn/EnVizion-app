import { PageGrow, ReducedMotion } from "../navigationMotion";
import React, { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { activeAppearance, themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { Button, C, Card, Icon, S, Txt } from "../ui";
import {
  emergencyWarningSigns,
  safeEmergencyDialNumber,
  strokeBEFAST,
} from "../emergencyGuidanceHelpers";
import type { ZoneId } from "../learnPresentation";
import { zoneStyle } from "../zoneColors";

const { red } = zoneStyle;
// The shared mapping reads this dark brown as rose, so dark mode names its amber here.
const textOn = (zone: ZoneId) =>
  zone === "yellow" && activeAppearance() === "dark" ? "#F1CD8D" : themeForeground(zoneStyle[zone].text);

function ZoneCard({ zone, icon, title, children }: {
  zone: ZoneId;
  icon: string;
  title: string;
  children: React.ReactNode;
}) {
  const look = zoneStyle[zone];
  return (
    <Card style={{
      borderRadius: 25,
      gap: 12,
      backgroundColor: themeSurface(look.bg),
      borderColor: themeBorder(look.border),
    }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: look.pill }}>
          <Icon name={icon} color={look.pillText} size={21} />
        </View>
        <Text accessibilityRole="header" style={[S.h2, { flex: 1, fontSize: 19, lineHeight: 25, color: textOn(zone) }]}>{title}</Text>
      </View>
      {children}
    </Card>
  );
}

/** Yellow means "contact the care team" in Learn, so the signs here say in red that they cannot wait. */
function CallNow({ children }: { children: string }) {
  return (
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 16, paddingLeft: 10, paddingRight: 13, paddingVertical: 6, backgroundColor: red.pill }}>
      <Icon name="call" size={15} color={red.pillText} />
      <Text style={{ flexShrink: 1, fontFamily: "DMSans_700Bold", fontSize: 13, lineHeight: 18, color: red.pillText }}>{children}</Text>
    </View>
  );
}

function RedButton({ title, icon, onPress }: { title: string; icon: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54, borderRadius: 27, paddingHorizontal: 20, paddingVertical: 14, gap: 9,
        flexDirection: "row", alignItems: "center", justifyContent: "center",
        backgroundColor: red.pill, opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} size={19} color={red.pillText} />
      <Text style={[S.h3, { flexShrink: 1, fontSize: 15, color: red.pillText }]}>{title}</Text>
    </Pressable>
  );
}

type EmergencyGuidanceModalProps = {
  visible: boolean;
  emergencyNumber: string;
  canEdit: boolean;
  onClose: () => void;
  onEditNumber: () => void;
  onViewContacts: () => void;
};

export function EmergencyGuidanceModal({
  visible,
  emergencyNumber,
  canEdit,
  onClose,
  onEditNumber,
  onViewContacts,
}: EmergencyGuidanceModalProps) {
  const reducedMotion = React.useContext(ReducedMotion);
  const [callError, setCallError] = useState("");
  const dialNumber = safeEmergencyDialNumber(emergencyNumber);

  useEffect(() => {
    if (visible) setCallError("");
  }, [visible, emergencyNumber]);

  async function openPhoneDialer() {
    if (!dialNumber) return;
    setCallError("");
    try {
      // Explicit user action only: EnVizion NEVER calls or notifies responders automatically.
      await Linking.openURL("tel:" + dialNumber);
    } catch {
      setCallError(
        "The phone dialer could not open. Call your local emergency service directly using a phone.",
      );
    }
  }

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? "none" : "fade"}
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <PageGrow enter>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 38,
            gap: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close emergency guidance"
              onPress={onClose}
              style={({ pressed }) => ({
                width: 46,
                height: 46,
                borderRadius: 23,
                backgroundColor: themeBackground("#F0E5F8"),
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Icon name="arrow-back-outline" color={themeForeground("#7438A8")} size={23} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[S.h2, { fontSize: 23 }]}>
                Emergency help
              </Text>
              <Txt style={S.small}>Know when and how to get urgent help</Txt>
            </View>
          </View>

          <ZoneCard zone="red" icon="alert" title="In immediate danger?">
            <Txt style={{ color: textOn("red") }}>
              Contact local emergency services directly now. Do not wait for an app notification,
              a care-team reply, or this page to load.
            </Txt>
            {dialNumber ? (
              <RedButton
                title={"Open phone dialer · " + dialNumber}
                icon="call-outline"
                onPress={() => void openPhoneDialer()}
              />
            ) : (
              <>
                <Text style={[S.h3, { fontSize: 14, color: textOn("red") }]}>
                  No valid emergency service number is saved for this care profile.
                </Text>
                <Txt style={[S.small, { color: textOn("red") }]}>
                  Use the emergency number for your location from a trusted source.
                  EnVizion cannot determine or dial it automatically.
                </Txt>
                {canEdit && (
                  <RedButton
                    title="Add emergency number"
                    icon="create-outline"
                    onPress={onEditNumber}
                  />
                )}
              </>
            )}
            {!!callError && (
              <Text accessibilityRole="alert" style={[S.h3, { color: themeForeground(red.pill) }]}>
                {callError}
              </Text>
            )}
            <Txt style={[S.small, { color: textOn("red") }]}>
              This is guidance only. Opening the dialer does not confirm a call was connected;
              EnVizion does not automatically alert or dispatch emergency responders.
            </Txt>
          </ZoneCard>

          <ZoneCard zone="yellow" icon="pulse" title="Warning signs">
            <CallNow>Call emergency services for any of these</CallNow>
            {emergencyWarningSigns.map((sign) => (
              <View key={sign.title} style={{ flexDirection: "row", gap: 9 }}>
                <Icon name="alert-circle-outline" size={19} color={themeForeground(red.pill)} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[S.h3, { fontSize: 15, color: textOn("yellow") }]}>{sign.title}</Text>
                  <Txt style={{ lineHeight: 20, color: textOn("yellow") }}>{sign.detail}</Txt>
                </View>
              </View>
            ))}
          </ZoneCard>

          <ZoneCard zone="yellow" icon="flash" title="Stroke warning signs">
            <CallNow>Call emergency services right away</CallNow>
            <Txt style={{ color: textOn("yellow") }}>Remember B.E. F.A.S.T. — sudden symptoms are an emergency.</Txt>
            {strokeBEFAST.map((step) => (
              <View key={step.letter} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{
                  width: 35, height: 35, borderRadius: 12,
                  backgroundColor: red.pill,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={[S.h3, { color: red.pillText }]}>
                    {step.letter}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.h3, { fontSize: 15, color: textOn("yellow") }]}>{step.label}</Text>
                  <Txt style={{ lineHeight: 20, color: textOn("yellow") }}>{step.detail}</Txt>
                </View>
              </View>
            ))}
            <Txt style={{ lineHeight: 20, color: textOn("yellow") }}>
              Call emergency services even if sudden stroke-like symptoms seem to improve.
              Tell responders when the symptoms started, if known.
            </Txt>
          </ZoneCard>

          <ZoneCard zone="green" icon="checkmark" title="While getting help">
            <Txt style={{ color: textOn("green") }}>1. Tell the dispatcher the location, symptoms, and when they started.</Txt>
            <Txt style={{ color: textOn("green") }}>2. Stay with the person when safe and follow the dispatcher's instructions.</Txt>
            <Txt style={{ color: textOn("green") }}>
              3. If readily available, share allergies, current medications, important conditions,
              and care directives from the verified Emergency summary.
            </Txt>
            <Txt style={[S.small, { color: textOn("green") }]}>
              Follow the person's clinician-approved emergency action plan if one is available.
              This general guidance is not a substitute for that plan.
            </Txt>
          </ZoneCard>

          {canEdit && <Button
            title="View care contacts"
            icon="people-outline"
            secondary
            onPress={onViewContacts}
          />}
          <Button
            title="Back to emergency information"
            icon="arrow-back-outline"
            secondary
            onPress={onClose}
          />
          <Txt style={[S.small, { textAlign: "center", lineHeight: 19 }]}>
            Educational safety guidance only. No diagnosis, emergency monitoring,
            automated call, or emergency dispatch is provided.
          </Txt>
        </ScrollView>
        </PageGrow>
      </SafeAreaView>
    </Modal>
  );
}
