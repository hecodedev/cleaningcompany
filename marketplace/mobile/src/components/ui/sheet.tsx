import { useState, type ReactNode, type Ref } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, divider, fill, row } from "@/theme";
import { X } from "./icons";
import { FormScroll, KeyboardAvoider, type FormScrollHandle } from "./keyboard";
import { IconButton, T } from "./primitives";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  scrollRef?: Ref<FormScrollHandle>;
}

/** Folha inferior. O botão voltar do Android fecha a folha. */
export function Sheet({ open, onClose, title, children, footer, scrollRef }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [keyboard, setKeyboard] = useState(false);
  const bottom = keyboard ? 12 : Math.max(insets.bottom, 12) + 8;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.overlay }}>
        <Pressable style={fill} onPress={onClose} aria-hidden importantForAccessibility="no" tabIndex={-1} />
        <KeyboardAvoider style={{ flex: 1, justifyContent: "flex-end", paddingTop: Math.max(insets.top + 16, height * 0.06), pointerEvents: "box-none" }} onOpenChange={setKeyboard}>
          <View
            aria-modal
            aria-label={title}
            style={{ flexShrink: 1, width: "100%", maxWidth: 560, alignSelf: "center", backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" }}
          >
            <View style={[row, { justifyContent: "space-between", gap: 12, paddingLeft: 20, paddingRight: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }]}>
              <T heading size={18} weight="bold" style={{ flexShrink: 1 }}>{title}</T>
              <IconButton plain icon={X} label="Fechar" onPress={onClose} />
            </View>
            <FormScroll ref={scrollRef} style={{ flexGrow: 0, flexShrink: 1 }} contentStyle={{ padding: 20, paddingBottom: footer ? 20 : bottom }}>
              {open && children}
            </FormScroll>
            {footer && <View style={[row, divider, { gap: 12, padding: 16, paddingBottom: bottom }]}>{footer}</View>}
          </View>
        </KeyboardAvoider>
      </View>
    </Modal>
  );
}
