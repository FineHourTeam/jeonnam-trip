// English translation of the terms and privacy policy — same section order as legal.ts (the Korean original prevails).
import { CONTACT_EMAIL, CONTACT_NAME, CONTACT_PHONE, type LegalDoc } from "./legal";

const EFFECTIVE_DATE = "November 29, 2026";
const PHONE_INTL = `${CONTACT_PHONE} (+82-10-6878-4964)`;

export const TERMS_EN: LegalDoc = {
  title: "Terms of Service",
  effectiveDate: EFFECTIVE_DATE,
  sections: [
    {
      heading: "Article 1 (Purpose)",
      body: [
        'These terms set out the rights, obligations, and responsibilities of the operator and members in using the 머물전남 service (the "Service").',
      ],
    },
    {
      heading: "Article 2 (Definitions)",
      body: [
        [
          "Service: a web service (jeonnam-trip.web.app) for browsing festivals and places in Jeollanam-do, calculating driving times, and creating, saving, and sharing trip plans.",
          "Member: a person who has agreed to these terms and to the collection and use of personal information, and has logged in with a Kakao or Google account.",
          "Trip: a travel plan a member has created or saved.",
          "Saved: where a member keeps saved places, places they added themselves, and SNS links.",
          "Share link: a public address that lets others view a trip the member chose.",
        ],
      ],
    },
    {
      heading: "Article 3 (Posting and Changes)",
      body: [
        "The operator posts these terms in the Service so that anyone can read them.",
        "When the terms change, the operator announces the changes and the effective date in the Service at least 7 days in advance, or at least 30 days in advance if the change is unfavorable to members.",
        "Members who do not agree to the revised terms may withdraw before the effective date. The announcement will state that members who do not withdraw by the effective date are deemed to have agreed, and continued use after that date is treated as agreement to the revised terms.",
      ],
    },
    {
      heading: "Article 4 (Membership and Accounts)",
      body: [
        "Anyone aged 14 or older can become a member. You become a member by logging in with a Kakao or Google account, then confirming that you are 14 or older and agreeing to these terms and to the collection and use of personal information.",
        "People under 14 cannot become members. If a member is found to be under 14, the operator deletes the account and saved information without delay.",
        "Members are responsible for managing their own Kakao or Google accounts and must not log in with someone else's account.",
      ],
    },
    {
      heading: "Article 5 (Services Provided)",
      body: [
        "The Service is free and provides the following features.",
        [
          "Viewing festival, place, and creator course information for Jeollanam-do",
          "Creating trips by date and place, and scheduling that reflects opening hours and driving times",
          "Saving trips and places, and opening them again on other devices",
          "Creating share links and copying shared trips",
        ],
        "Browsing and creating trips are available without logging in. Saving and sharing require logging in.",
      ],
    },
    {
      heading: "Article 6 (Accuracy of Information)",
      body: [
        "Festival schedules, opening hours, fees, and driving times are reference information based on public sources and map service calculations. They may differ from reality depending on local circumstances or traffic, so please check official notices before visiting.",
        "The operator strives to keep information accurate. However, the operator is not liable for losses caused by information that differs from reality unless the operator acted intentionally or with gross negligence.",
      ],
    },
    {
      heading: "Article 7 (Member Content)",
      body: [
        "Rights to the trips, notes, and saved items a member creates belong to the member. The operator uses this content only to the extent needed to provide saving, display, and sharing features.",
        "When a member creates a share link, anyone with the link can view that trip, and logged-in members can copy it to their own trips. Personal notes and each day's start and end points are not included in share links.",
        "Sharing can be stopped at any time. Trips that others have already copied remain theirs even after sharing stops.",
        "For SNS links, only the original address is saved, and rights to the original content belong to its creator.",
      ],
    },
    {
      heading: "Article 8 (Prohibited Conduct)",
      body: [
        "Members must not engage in the following conduct.",
        [
          "Using another person's account or personal information without permission",
          "Disrupting the Service, such as excessive automated requests, unauthorized crawling, or bypassing security",
          "Collecting the Service's information in bulk for commercial use without the operator's permission",
          "Sharing content that infringes others' rights, such as copyright, reputation, or privacy",
          "Any other conduct that violates the law",
        ],
      ],
    },
    {
      heading: "Article 9 (Restrictions on Use)",
      body: [
        "If a member violates Article 8, the operator may stop share links, restrict use of the Service, or delete the account as needed. The operator notifies the member of the reason beforehand, or afterwards if urgent action is required.",
      ],
    },
    {
      heading: "Article 10 (Changes to and Suspension of the Service)",
      body: [
        "The operator may change or temporarily suspend all or part of the Service for maintenance, outages, problems with external services such as maps or login, or operational reasons.",
        "If the Service is discontinued, the operator announces it in the Service at least 30 days in advance.",
      ],
    },
    {
      heading: "Article 11 (Withdrawal)",
      body: [
        "Members can withdraw at any time from My account > Delete account. Deleting removes the login account and saved trips, share links, saved items (saved places and places added by the member), and SNS links immediately, and this cannot be undone.",
        "To protect the account, if more than 5 minutes have passed since you logged in, you need to log in again before deleting.",
        `If you cannot log in to delete the account yourself, please send a request to ${CONTACT_EMAIL}. The operator will delete it within 10 days and let you know the result.`,
      ],
    },
    {
      heading: "Article 12 (Limitation of Liability)",
      body: [
        "The operator is not liable for losses caused by events beyond its control, such as natural disasters or outages of external services, or by the member's own fault. However, the operator remains liable for losses caused by its intentional misconduct or gross negligence regardless of this article.",
      ],
    },
    {
      heading: "Article 13 (Governing Law and Jurisdiction)",
      body: [
        "These terms are governed by the laws of the Republic of Korea, and the competent court for disputes about use of the Service is determined under the Civil Procedure Act of Korea.",
      ],
    },
    {
      heading: "Article 14 (Contact)",
      body: [`Operator: ${CONTACT_NAME}`, `Email: ${CONTACT_EMAIL}`],
    },
    {
      heading: "Addendum",
      body: [`These terms take effect on ${EFFECTIVE_DATE}.`],
    },
  ],
};

export const PRIVACY_EN: LegalDoc = {
  title: "Privacy Policy",
  effectiveDate: EFFECTIVE_DATE,
  sections: [
    {
      heading: "1. Personal Information We Process",
      body: [
        "Information received at login (required)",
        [
          "Kakao login: Kakao member number, nickname",
          "Google login: name, email address, profile photo, Google account identifier",
        ],
        "Information members enter while using the Service",
        [
          "Trip titles, dates, places visited, and notes",
          "Each day's start and end points (such as lodging)",
          "Saved places with their tags and notes",
          "Names, addresses, and locations of places members add themselves",
          "SNS link addresses and notes",
          "Trips made public through share links",
        ],
        "Information recorded automatically during use",
        [
          "IP address, access time, browser and device information",
          "When you agreed to the terms and to the collection and use of personal information, and the effective date of the terms you agreed to",
        ],
        "Trips and SNS links being written without logging in are not sent to the server; they stay only in the browser storage of the device in use.",
      ],
    },
    {
      heading: "2. Purposes of Processing",
      body: [
        [
          "Identifying members, keeping them logged in, and preventing misuse",
          "Saving trips and places, and opening them again on other devices",
          "Calculating driving routes and times",
          "Providing share links",
          "Responding to inquiries, checking errors, and improving the Service",
        ],
      ],
    },
    {
      heading: "3. Retention and Destruction",
      body: [
        "Member information and saved content are kept until the member withdraws. Selecting My account > Delete account immediately deletes the login account (Kakao member number and nickname, or Google name, email, profile photo, and account identifier), trips, share links, saved items (saved places and places added by the member), and SNS links, along with any trip still being written on that device.",
        "If you request withdrawal by email, the same data is deleted within 10 days and you are notified of the result.",
        "The connection between your Kakao account and the Service can be removed under Connected Services in your Kakao account settings.",
        "Trips already copied by other members belong to them and are not deleted.",
        "Access logs are deleted automatically after Google Cloud's default retention period (30 days).",
        "Deleted electronic files are erased in a way that cannot be recovered.",
      ],
    },
    {
      heading: "4. Provision to Third Parties",
      body: [
        "We do not provide personal information to third parties. However, we may provide it to the extent required when investigative agencies or others request it through procedures set by law.",
        "When a member creates a share link, anyone with the link can view that trip. Personal notes and each day's start and end points are not included in share links.",
      ],
    },
    {
      heading: "5. Outsourcing of Processing",
      body: [
        "To operate the Service, we entrust personal information processing to the following companies.",
        [
          "Kakao Corp.: Kakao login (member authentication)",
          "Google LLC (Firebase): Google login (member authentication), data storage, hosting, and running server functions",
          "NAVER Cloud Corp.: map display and calculating driving routes and times (only coordinates of places visited and start and end points are sent)",
        ],
      ],
    },
    {
      heading: "6. Overseas Transfer",
      body: [
        "For login and operation of the Service, personal information may be transferred overseas as follows.",
        [
          "Recipient: Google LLC (for privacy inquiries, follow the guidance at policies.google.com/privacy)",
          "Countries: the United States and other countries where Google operates data centers",
          "Time and method: transmitted over the network whenever the Service is used",
          "Items: login information (Kakao member number and nickname; Google name, email, profile photo, and account identifier) and access logs",
          "Purpose: member authentication and operation of the Service",
          "Retention: until the member withdraws",
        ],
        "Trip and saved-item data and server functions are stored and run in the Seoul region (asia-northeast3).",
        "If you do not want your information transferred overseas, you can browse and create trips without logging in. In that case, saving and sharing are not available.",
      ],
    },
    {
      heading: "7. Your Rights and How to Exercise Them",
      body: [
        "Members may request access to, correction, deletion, or suspension of processing of their personal information at any time. Send a request to the privacy officer's email below, and we will handle it within 10 days and let you know the result.",
        "You can withdraw consent and delete all information immediately from My account > Delete account.",
        "A legal representative or an authorized person may make the same request with a power of attorney.",
      ],
    },
    {
      heading: "8. Children Under 14",
      body: [
        "Children under 14 cannot become members. If a member is found to be under 14, the account and saved information are deleted without delay.",
      ],
    },
    {
      heading: "9. Automatic Collection Tools",
      body: [
        "We do not use advertising or behavioral analytics tools.",
        [
          "Authentication information is kept in browser storage (IndexedDB) to keep you logged in.",
          "Trips and SNS links being written before login, and your chosen display language, are kept in browser storage (localStorage).",
        ],
        "Clearing this site's data in your browser settings removes them. Doing so logs you out and removes anything you were writing.",
      ],
    },
    {
      heading: "10. Security Measures",
      body: [
        [
          "All communication is encrypted with HTTPS.",
          "Database security rules allow members to read and write only their own data.",
          "Administrator features are available only to designated operator accounts.",
          "We never receive passwords directly; identity is confirmed only through Kakao or Google login.",
          "Secret keys for external services are kept in a separate secret store (Secret Manager).",
        ],
      ],
    },
    {
      heading: "11. Privacy Officer",
      body: [
        "For inquiries, complaints, or remedies related to personal information, please contact:",
        [`Name: ${CONTACT_NAME}`, `Email: ${CONTACT_EMAIL}`, `Phone: ${PHONE_INTL}`],
      ],
    },
    {
      heading: "12. Remedies for Infringement",
      body: [
        "If you need help with an infringement of personal information, you can contact the following Korean agencies.",
        [
          "Personal Information Dispute Mediation Committee: 1833-6972 (www.kopico.go.kr)",
          "Personal Information Infringement Report Center: 118 (privacy.kisa.or.kr)",
          "Supreme Prosecutors' Office: 1301 (www.spo.go.kr)",
          "Korean National Police Agency: 182 (ecrm.police.go.kr)",
        ],
      ],
    },
    {
      heading: "13. Changes to This Policy",
      body: [
        `This policy takes effect on ${EFFECTIVE_DATE}. When it changes, we announce the changes in the Service at least 7 days in advance, or at least 30 days in advance if the change is unfavorable to members.`,
      ],
    },
  ],
};
