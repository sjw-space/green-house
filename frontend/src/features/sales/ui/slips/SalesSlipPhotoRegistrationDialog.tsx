import type { SalesSlip } from "@/entities/farm/types";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { MobilePhotoRegistration } from "../mobile/MobilePhotoRegistration";
import { PhotoRegistrationWindow } from "./PhotoRegistrationWindow";
import { usePhotoRegistrationScreen } from "./usePhotoRegistrationScreen";

export function SalesSlipPhotoRegistrationDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (slip: SalesSlip) => Promise<void>;
}) {
  // The state lives here so photos survive a tablet rotating across the phone breakpoint.
  const screen = usePhotoRegistrationScreen({ onSaved, onClose });
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  return mobile ? (
    <MobilePhotoRegistration screen={screen} />
  ) : (
    <PhotoRegistrationWindow screen={screen} />
  );
}
