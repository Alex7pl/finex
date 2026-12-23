import { initials } from "@finex/shared/users/users.format.js";
import { StyleSheet, View } from "react-native";
import { useUser } from "@/data/queries";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { ProfileSheet } from "./ProfileSheet";

/** The arch with the initials, at the top of every tab. */
export function ProfileButton() {
  const { data: user } = useUser();
  if (!user) return null;
  return (
    <Tap
      onPress={() => openSheet(<ProfileSheet user={user} />)}
      accessibilityLabel={`Abrir perfil de ${user.username}`}
      style={styles.button}
    >
      <View style={styles.arch}>
        <Txt size={13} font="semibold" color={color.ivory} maxFontSizeMultiplier={1}>{initials(user.username)}</Txt>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: { width: target, height: target, alignItems: "center", justifyContent: "center" },
  arch: {
    width: 32,
    height: 38,
    paddingTop: 5,
    alignItems: "center",
    justifyContent: "center",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: color.petrol,
  },
});
