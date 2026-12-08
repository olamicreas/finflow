import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import * as Haptics from "expo-haptics";
import { Colors } from "../theme/colors";
import { useFinFlow } from "../context/FinFlowContext";

interface Props {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onSuccess: (pin: string) => void;
  onCancel: () => void;
}

export const PasscodeModal: React.FC<Props> = ({
  visible,
  title = "Verify Transaction",
  subtitle = "Use Face ID or your 4-digit PIN to authorize",
  onSuccess,
  onCancel,
}) => {
  const { user } = useFinFlow();
  const [pin, setPin] = useState<string>("");
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [bioHint, setBioHint] = useState<string | null>(null);

  const storageKey = `@creaspay_tx_pin_${user?.id || "default"}`;

  useEffect(() => {
    if (!visible) {
      setPin("");
      setBioHint(null);
      return;
    }

    let mounted = true;
    (async () => {
      try {
        const [hasHw, isEnrolled, storedPin] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          AsyncStorage.getItem(storageKey),
        ]);
        if (mounted) {
          setBiometricsAvailable(hasHw && isEnrolled);
          setSavedPin(storedPin && storedPin.length === 4 ? storedPin : null);
        }
      } catch {
        if (mounted) setBiometricsAvailable(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [visible, storageKey]);

  const handleKeyPress = (num: string) => {
    setBioHint(null);
    Haptics.selectionAsync().catch(() => {});
    if (pin.length < 4) {
      const nextPin = pin + num;
      setPin(nextPin);
      if (nextPin.length === 4) {
        AsyncStorage.setItem(storageKey, nextPin).catch(() => {});
        setTimeout(() => {
          onSuccess(nextPin);
          setPin("");
        }, 150);
      }
    }
  };

  const handleBiometricVerify = async () => {
    if (!biometricsAvailable) return;
    if (!savedPin) {
      setBioHint("Enter your 4-digit PIN once to link Face ID for future transactions.");
      return;
    }

    try {
      setBioHint(null);
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: title,
        cancelLabel: "Use PIN",
        disableDeviceFallback: false,
      });

      if (res.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onSuccess(savedPin);
        setPin("");
      }
    } catch {
      setBioHint("Biometric check cancelled. Please enter your 4-digit PIN.");
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
    }
  };

  const handleClose = () => {
    setPin("");
    setBioHint(null);
    onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textOnSheetMuted} />
            </TouchableOpacity>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          {/* 4-PIN Indicators */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = pin.length > idx;
              return (
                <View
                  key={idx}
                  style={[styles.dot, filled && styles.dotFilled]}
                />
              );
            })}
          </View>

          {biometricsAvailable && (
            <TouchableOpacity
              style={styles.bioPill}
              onPress={handleBiometricVerify}
              activeOpacity={0.75}
            >
              <Ionicons name="scan-outline" size={16} color={Colors.primary} />
              <Text style={styles.bioPillText}>
                {savedPin ? "Verify with Face ID / Biometrics" : "Link Face ID (enter PIN once)"}
              </Text>
            </TouchableOpacity>
          )}

          {bioHint && <Text style={styles.bioHintText}>{bioHint}</Text>}

          {/* Keypad */}
          <View style={styles.keypad}>
            {[
              ["1", "2", "3"],
              ["4", "5", "6"],
              ["7", "8", "9"],
              ["bio", "0", "delete"],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((item, cIdx) => {
                  if (item === "bio") {
                    if (!biometricsAvailable) {
                      return <View key={cIdx} style={styles.keyBtnEmpty} />;
                    }
                    return (
                      <TouchableOpacity
                        key={cIdx}
                        style={[styles.keyBtn, styles.keyBtnBio]}
                        onPress={handleBiometricVerify}
                        activeOpacity={0.6}
                      >
                        <Ionicons
                          name="scan-outline"
                          size={24}
                          color={Colors.primary}
                        />
                      </TouchableOpacity>
                    );
                  }
                  if (item === "delete") {
                    return (
                      <TouchableOpacity
                        key={cIdx}
                        style={styles.keyBtn}
                        onPress={handleDelete}
                        activeOpacity={0.6}
                      >
                        <Ionicons
                          name="backspace-outline"
                          size={22}
                          color={Colors.textOnSheet}
                        />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={cIdx}
                      style={styles.keyBtn}
                      onPress={() => handleKeyPress(item)}
                      activeOpacity={0.6}
                    >
                      <Text style={styles.keyText}>{item}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          <Text style={styles.hintText}>
            Authorize using either your 4-digit PIN or Biometrics
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 7, 12, 0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingTop: 12,
    paddingBottom: 38,
    paddingHorizontal: 24,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginBottom: 12,
  },
  header: {
    alignItems: "center",
    marginBottom: 14,
    position: "relative",
  },
  closeBtn: {
    position: "absolute",
    right: 0,
    top: 0,
    padding: 6,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: Colors.textOnSheet,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textOnSheetMuted,
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 20,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 14,
    gap: 18,
  },
  dot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: Colors.sheetSurface,
  },
  dotFilled: {
    backgroundColor: Colors.primary,
    transform: [{ scale: 1.15 }],
  },
  bioPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: "rgba(255, 30, 117, 0.08)",
    marginBottom: 8,
  },
  bioPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  bioHintText: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: Colors.primary,
    marginBottom: 6,
    paddingHorizontal: 12,
  },
  keypad: {
    marginTop: 8,
    alignItems: "center",
  },
  keypadRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 12,
    gap: 22,
  },
  keyBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.sheetSurface,
    justifyContent: "center",
    alignItems: "center",
  },
  keyBtnBio: {
    backgroundColor: "rgba(255, 30, 117, 0.08)",
  },
  keyBtnEmpty: {
    width: 68,
    height: 68,
  },
  keyText: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.textOnSheet,
  },
  hintText: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textOnSheetMuted,
    marginTop: 8,
  },
});
