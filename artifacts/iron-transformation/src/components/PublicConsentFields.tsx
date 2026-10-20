import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { useTranslation } from "react-i18next";

interface PublicConsentFieldsProps {
  automatedVoiceCallConsent?: boolean;
  transactionalSmsConsent: boolean;
  onAutomatedVoiceCallConsentChange?: (checked: boolean) => void;
  onTransactionalSmsConsentChange: (checked: boolean) => void;
  showAutomatedVoiceCallConsent?: boolean;
  showAutomatedVoiceCallNotice?: boolean;
  className?: string;
  idPrefix?: string;
}

export default function PublicConsentFields({
  automatedVoiceCallConsent = false,
  transactionalSmsConsent,
  onAutomatedVoiceCallConsentChange = () => {},
  onTransactionalSmsConsentChange,
  showAutomatedVoiceCallConsent = false,
  showAutomatedVoiceCallNotice = false,
  className = "",
  idPrefix = "public",
}: PublicConsentFieldsProps) {
  const { t } = useTranslation();

  return (
    <div className={`space-y-3 ${className}`} data-testid="public-contact-consents">
      <p className="text-xs leading-5 text-muted-foreground">
        {t("consent.optionalNotice")}
      </p>
      {showAutomatedVoiceCallNotice && (
        <p className="text-xs leading-5 text-muted-foreground">
          {t("consent.quoteFollowUpCallNotice")}
        </p>
      )}
      {showAutomatedVoiceCallConsent && (
        <div className="flex items-start gap-2">
          <Checkbox
            id={`${idPrefix}-automated-voice-call-consent`}
            checked={automatedVoiceCallConsent}
            onCheckedChange={(checked) => onAutomatedVoiceCallConsentChange(checked === true)}
            data-testid={`${idPrefix}-checkbox-automated-voice-call-consent`}
          />
          <Label htmlFor={`${idPrefix}-automated-voice-call-consent`} className="cursor-pointer text-xs font-normal leading-5">
            {t("consent.automatedVoiceCall")}
          </Label>
        </div>
      )}
      <div className="flex items-start gap-2">
        <Checkbox
          id={`${idPrefix}-transactional-sms-consent`}
          checked={transactionalSmsConsent}
          onCheckedChange={(checked) => onTransactionalSmsConsentChange(checked === true)}
          data-testid={`${idPrefix}-checkbox-transactional-sms-consent`}
        />
        <Label htmlFor={`${idPrefix}-transactional-sms-consent`} className="cursor-pointer text-xs font-normal leading-5">
          {t("consent.transactionalSms")}
        </Label>
      </div>
    </div>
  );
}