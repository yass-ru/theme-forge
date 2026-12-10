import type { ThemeSettings } from "../../theme/settings";
import type { SetTheme } from "../useThemeState";

export interface SectionProps {
    s: ThemeSettings;
    set: SetTheme;
    toast: (text: string) => void;
}
