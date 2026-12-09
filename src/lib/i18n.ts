export type Language = "en" | "gu";

export const LANG_STORAGE_KEY = "paybhai_lang";
export const LANG_PROMPT_SESSION_KEY = "paybhai_show_lang_popup";

export function formatINR(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

export const translations = {
  en: {
    appName: "Paybhai",
    appTagline: "Group Expense Ledger & Easy Hisab",
    loadingLedger: "Opening ledger book...",
    hiPrefix: "Hi,",
    adminTag: "Admin",
    logout: "Logout",
    settings: "Settings",
    notifications: "Notifications",
    personalView: "My Ledger",
    adminView: "All Group",
    langShortEn: "EN",
    langShortGu: "ગુજ",

    // Language Popup
    langPopupBadge: "WELCOME TO PAYBHAI",
    langPopupTitle: "Choose Your Language",
    langPopupSubtitle: "તમારી પસંદગીની ભાષા પસંદ કરો · Pick how you want to read your hisab",
    langEnglishName: "English",
    langEnglishDesc: "Clear ledger terms: You Need to Pay · Mark Paid · Settled",
    langGujaratiName: "ગુજરાતી (Gujarati)",
    langGujaratiDesc: "સરળ ગુજરાતીમાં હિસાબ: ચૂકવવાના · ચૂકવ્યું · મળ્યા ✓",
    langPopupNote: "You can switch anytime from the top bar.",

    // Manila Folder Tabs
    tabOverview: "Overview",
    tabExpenses: "Expenses",
    tabBills: "Bills",

    // Primary Actions
    recordPayment: "Record Payment",
    addExpense: "Add Expense",

    // Summary Cards
    youNeedToPay: "You Need to Pay",
    youWillReceive: "You Will Receive",
    yourNetStatus: "Net Hisab",
    nothingPending: "Nothing pending",
    toPeople: (n: number) => `To ${n} ${n === 1 ? "person" : "people"}`,
    fromPeople: (n: number) => `From ${n} ${n === 1 ? "person" : "people"}`,
    allSettledStamp: "ALL SETTLED ✓",
    receiveLabel: "to receive",
    payLabel: "to pay",
    yourPaidStat: "Paid",
    yourShareStat: "Share",
    awaitingConfirmChip: (amt: number) => `₹${formatINR(amt)} awaiting verify`,

    // Two-Sided Verification Flow
    verifyBannerTitle: "Payments Waiting Your Confirmation",
    verifyBannerSub: "Tap Received only after money reaches your UPI / cash.",
    markedPaidMessage: (name: string, amt: number) =>
      `${name} marked ₹${formatINR(amt)} as paid to you`,
    confirmReceivedBtn: "✓ Received",
    confirmingBtn: "Confirming...",
    notReceivedBtn: "Not Received",
    rejectingBtn: "Marking...",
    waitingForOtherBanner: (name: string, amt: number) =>
      `₹${formatINR(amt)} marked paid — Waiting for ${name} to click Received`,
    waitingBadge: "WAITING VERIFY",
    verifiedBadge: "SETTLED ✓",
    notReceivedBadge: "NOT RECEIVED",
    unpaidBadge: "DUE",
    cancelClaimBtn: "Cancel Claim",
    cancellingBtn: "Cancelling...",
    payRemainingBtn: (amt: number) => `Pay ₹${formatINR(amt)} Left`,
    markPaidBtn: "Mark Paid",
    markReceivedBtn: "Mark Received",
    retryMarkPaidBtn: "Mark Paid Again",
    rejectedAlertNote: (name: string, amt: number) =>
      `${name} marked ₹${formatINR(amt)} as not received. Please check & retry.`,
    dismissBtn: "Dismiss",

    // Pairwise Breakdown
    payToLabel: "Pay to",
    receiveFromLabel: "Receive from",
    noOneToPay: "✓ You don't owe anyone right now.",
    noOneToReceive: "No pending amount to receive from anyone.",
    hisabDetailsToggle: "See +/- Hisab Details",
    forWhatHisab: "Itemized Ledger (+/- Hisab)",
    totalSplitBy: (total: number, count: number, payer: string) =>
      `Total ₹${formatINR(total)} ÷ ${count} ${count === 1 ? "person" : "people"} · Paid by ${payer}`,
    tagYourShare: (amt: number) => `+₹${formatINR(amt)} (your share)`,
    tagTheirShare: (amt: number) => `+₹${formatINR(amt)} (their share)`,
    tagAdjusted: (amt: number) => `−₹${formatINR(amt)} (adjusted)`,
    tagPaid: (amt: number) => `−₹${formatINR(amt)} (verified paid)`,
    tagSent: (amt: number) => `+₹${formatINR(amt)} (sent)`,
    tagReceivedIn: (amt: number) => `+₹${formatINR(amt)} (received)`,
    tagReceivedOut: (amt: number) => `−₹${formatINR(amt)} (received)`,
    paymentSentDesc: "Payment sent",
    paymentReceivedDesc: "Payment received",

    // Expenses Tab
    yourExpensesTitle: "Expense Ledger",
    searchExpensesPlaceholder: "Search expense or person...",
    filterAll: "All",
    filterIPaid: "I Paid",
    filterShared: "Shared With Me",
    noExpensesTitle: "Your ledger page is fresh & empty",
    noExpensesDesc: "Add your first trip or group expense so everyone stays updated automatically.",
    noMatchingExpenses: "No matching expenses found.",
    addFirstExpense: "Add First Expense",
    youPaidText: (amt: number) => `You paid ₹${formatINR(amt)}`,
    paidByText: (name: string, amt: number) => `Paid by ${name} (₹${formatINR(amt)})`,
    yourShareText: (share: number, count: number, names: string) =>
      `Your share: ₹${formatINR(share)} (${count}: ${names})`,
    paidForText: (names: string) => `Paid for ${names}`,
    editTitle: "Edit expense",
    deleteTitle: "Delete expense",

    // Bills Tab
    pendingBillsTitle: "Pending Verification",
    confirmedBillsTitle: "Verified Payment Receipts",
    settledPairsTitle: "Settled Friends (₹0)",
    rejectedBillsTitle: "Not Received / Returned",
    noBillsTitle: "No payment receipts yet",
    noBillsDesc: "When you mark a bill paid or confirm someone's payment, receipts appear here.",
    youPaidStamp: "YOU PAID ✓",
    receivedStamp: "RECEIVED ✓",
    pendingStamp: "PENDING VERIFY",
    rejectedStamp: "NOT RECEIVED",
    paidToText: (name: string) => `Paid to ${name}`,
    receivedFromText: (name: string) => `Received from ${name}`,
    settledZeroText: "Settled ₹0 ✓",

    // Modals
    modalAddExpense: "New Ledger Entry",
    modalEditExpense: "Edit Expense",
    dateLabel: "Date",
    descLabel: "Description (For what?)",
    descPlaceholder: "e.g. Train BRC → GDA / Riksha / Tea / Lunch",
    amountLabel: "Amount (₹)",
    whoPaidLabel: "Who paid?",
    whoSharedLabel: "Who shared this?",
    selectAll: "Select all",
    clearAll: "Clear",
    liveSplitHeading: (total: number, count: number, each: number) =>
      `Live Split: ₹${formatINR(total)} ÷ ${count} ${count === 1 ? "person" : "people"} = ₹${formatINR(each)} each`,
    liveSplitWillOwe: (names: string, each: number, payer: string) =>
      `${names} will owe ₹${formatINR(each)} each to ${payer} (auto +/- adjusted).`,
    liveSplitSelf: "Self expense (no one else owes anything).",
    saveExpenseBtn: "Save Expense & Notify",
    updateExpenseBtn: "Update Expense",
    savingBtn: "Saving...",

    modalRecordPayment: "Record Settlement",
    payerLabel: "Who paid? (Sender)",
    receiverLabel: "Paid to whom? (Receiver)",
    noteLabel: "Method / Note (optional)",
    notePlaceholder: "e.g. GPay / PhonePe / Cash",
    verificationNoticeSender:
      "Status starts as Pending Verification until the receiver taps Confirm Received.",
    verificationNoticeReceiver:
      "Since you are the receiver, this payment will be marked Settled ✓ immediately.",
    confirmPaidSubmitBtn: "Mark as Paid (Send for Verify)",
    confirmReceivedSubmitBtn: "✓ Confirm Received & Settle",
    recordingBtn: "Recording...",

    deleteExpenseHeading: "Delete Expense?",
    deletePaymentHeading: "Delete / Cancel Payment?",
    deleteConfirmText: (label: string) =>
      `Are you sure you want to remove ${label}? Balances recalculate immediately.`,
    cancelBtn: "Cancel",
    deleteBtn: "Delete",
    deletingBtn: "Removing...",

    notificationsTitle: "Ledger Alerts",
    noMessagesText: "No alerts yet.",
    retryBtn: "Retry",
    selectOnePersonErr: "Select at least one person who shared this cost.",
    samePersonErr: "Payer and receiver cannot be the same person.",
    actionFailedErr: "Could not complete action. Please retry.",

    // Login Page
    loginWelcome: "Open your group trip ledger",
    usernameLabel: "Username",
    usernamePlaceholder: "Enter username",
    passwordLabel: "Password",
    signInBtn: "Open Ledger",
    signingInBtn: "Opening...",
    networkError: "Network error — please check your connection.",
    loginLanguageHint: "Language popup appears right after login (EN / ગુજરાતી)",

    // Install & Push
    installAppBtn: "Install App",
    installAppFull: "Install Paybhai App",
    installReadyHint: "1-tap install · Works like a mobile app",
    enableAlertsTitle: "Turn ON Phone Alerts",
    enableAlertsSub: "Get notified when friends add expenses or mark payments paid",
    enableAlertsBtn: "Enable Alerts",
    alertsActiveText: "Phone alerts are ON",
    testAlertBtn: "Test Alert",

    // Admin Overview & Settings
    adminTotalSpent: "Total Group Spent",
    adminTotalExpenses: "Total Entries",
    adminPendingPairs: "Open Pair Balances",
    adminPendingSettlements: "All Pending Balances (Confirmed)",
    adminEveryoneSettled: "✓ Everyone is settled!",
    adminMembersSummary: "All Members Summary",
    adminAllPayments: "All Group Payments",
    adminAllExpenses: "All Group Expenses",
    adminSettingsTitle: "Admin Ledger Settings",
    adminOnlySub: "Krishna only",
    backToLedger: "← Back to Ledger",
    manageMembersBtn: "Add / Remove People",
    manageMembersTitle: "Manage People (Add / Remove)",
    addPersonTitle: "Add New Person",
    personNameLabel: "Full Name",
    personNamePlaceholder: "e.g. Rohan",
    personUsernameLabel: "Username (for login)",
    personUsernamePlaceholder: "e.g. rohan",
    personPasswordLabel: "Password",
    personPasswordPlaceholder: "Min 4 characters",
    addPersonBtn: "+ Add Person",
    addingPersonBtn: "Adding...",
    removePersonBtn: "Remove",
    removingPersonBtn: "Removing...",
    resetPasswordBtn: "Reset Password",
    newPasswordPlaceholder: "New password",
    savePasswordBtn: "Update",
    removePersonConfirm: (name: string, username: string) =>
      `Remove ${name} (@${username})? They will no longer be able to log in.`,
    memberAddedMsg: (name: string) => `${name} added! They can now log in.`,
    memberRemovedMsg: (name: string) => `${name} removed.`,
    passwordUpdatedMsg: (name: string) => `Password updated for ${name}.`,
    pendingSentFallbackTitle: "Payments Waiting Receiver Verification",
  },
  gu: {
    appName: "Paybhai (પેભાઈ)",
    appTagline: "સરળ ગ્રુપ હિસાબ અને ખાતાવહી",
    loadingLedger: "તમારી ખાતાવહી ખૂલી રહી છે...",
    hiPrefix: "નમસ્તે,",
    adminTag: "એડમિન",
    logout: "લૉગઆઉટ",
    settings: "સેટિંગ્સ",
    notifications: "સૂચનાઓ",
    personalView: "મારો હિસાબ",
    adminView: "આખું ગ્રુપ",
    langShortEn: "EN",
    langShortGu: "ગુજ",

    // Language Popup
    langPopupBadge: "PAYBHAI માં સ્વાગત છે",
    langPopupTitle: "તમારી ભાષા પસંદ કરો",
    langPopupSubtitle: "Choose Your Language · એપ કઈ ભાષામાં વાપરવી છે તે પસંદ કરો",
    langEnglishName: "English",
    langEnglishDesc: "Clear ledger terms: You Need to Pay · Mark Paid · Settled",
    langGujaratiName: "ગુજરાતી (Gujarati)",
    langGujaratiDesc: "સરળ ગુજરાતીમાં હિસાબ: ચૂકવવાના · ચૂકવ્યું · મળ્યા ✓",
    langPopupNote: "તમે ઉપરના બટનથી ગમે ત્યારે ભાષા બદલી શકો છો.",

    // Manila Folder Tabs
    tabOverview: "સારાંશ",
    tabExpenses: "ખર્ચ",
    tabBills: "બિલ્સ",

    // Primary Actions
    recordPayment: "ચૂકવણી નોંધો",
    addExpense: "ખર્ચ ઉમેરો",

    // Summary Cards
    youNeedToPay: "તમારે ચૂકવવાના",
    youWillReceive: "તમને મળવાના",
    yourNetStatus: "કુલ હિસાબ",
    nothingPending: "કંઈ બાકી નથી",
    toPeople: (n: number) => `${n} વ્યક્તિને આપવાના`,
    fromPeople: (n: number) => `${n} વ્યક્તિ પાસેથી લેવાના`,
    allSettledStamp: "બધો હિસાબ પૂર્ણ ✓",
    receiveLabel: "લેવાના",
    payLabel: "આપવાના",
    yourPaidStat: "ચૂકવ્યા",
    yourShareStat: "તમારો ભાગ",
    awaitingConfirmChip: (amt: number) => `₹${formatINR(amt)} ચકાસણી બાકી`,

    // Two-Sided Verification Flow
    verifyBannerTitle: "તમારી મંજૂરી બાકી છે (પૈસા મળ્યા?)",
    verifyBannerSub: "UPI કે રોકડ પૈસા મળી જાય પછી જ 'મળ્યા ✓' દબાવો.",
    markedPaidMessage: (name: string, amt: number) =>
      `${name} એ તમને ₹${formatINR(amt)} ચૂકવ્યા હોવાનું નોંધ્યું છે`,
    confirmReceivedBtn: "✓ મળ્યા (Settled)",
    confirmingBtn: "સેવ થાય છે...",
    notReceivedBtn: "નથી મળ્યા",
    rejectingBtn: "નોંધ થાય છે...",
    waitingForOtherBanner: (name: string, amt: number) =>
      `₹${formatINR(amt)} ચૂકવ્યું નોંધ્યું છે — ${name} 'મળ્યા' દબાવે તેની રાહ`,
    waitingBadge: "મંજૂરી બાકી",
    verifiedBadge: "ચૂકતે ✓",
    notReceivedBadge: "નથી મળ્યા",
    unpaidBadge: "બાકી",
    cancelClaimBtn: "રદ કરો",
    cancellingBtn: "રદ થાય છે...",
    payRemainingBtn: (amt: number) => `બાકી ₹${formatINR(amt)} ચૂકવો`,
    markPaidBtn: "મેં ચૂકવ્યા",
    markReceivedBtn: "મળ્યા નોંધો",
    retryMarkPaidBtn: "ફરી ચૂકવ્યું નોંધો",
    rejectedAlertNote: (name: string, amt: number) =>
      `${name} એ ₹${formatINR(amt)} નથી મળ્યા કહ્યું છે. કૃપા કરીને તપાસો.`,
    dismissBtn: "હટાવો",

    // Pairwise Breakdown
    payToLabel: "આમને આપવાના",
    receiveFromLabel: "આમની પાસેથી લેવાના",
    noOneToPay: "✓ અત્યારે તમારે કોઈને પૈસા આપવાના બાકી નથી.",
    noOneToReceive: "અત્યારે કોઈ પાસેથી પૈસા લેવાના બાકી નથી.",
    hisabDetailsToggle: "+/- હિસાબની વિગત જુઓ",
    forWhatHisab: "હિસાબની વિગત (+/-)",
    totalSplitBy: (total: number, count: number, payer: string) =>
      `કુલ ₹${formatINR(total)} ÷ ${count} વ્યક્તિ · ${payer} એ ચૂકવ્યા`,
    tagYourShare: (amt: number) => `+₹${formatINR(amt)} (તમારો ભાગ)`,
    tagTheirShare: (amt: number) => `+₹${formatINR(amt)} (તેમનો ભાગ)`,
    tagAdjusted: (amt: number) => `−₹${formatINR(amt)} (બાદ થયા)`,
    tagPaid: (amt: number) => `−₹${formatINR(amt)} (ચૂકવેલા)`,
    tagSent: (amt: number) => `+₹${formatINR(amt)} (મોકલેલા)`,
    tagReceivedIn: (amt: number) => `+₹${formatINR(amt)} (મળેલા)`,
    tagReceivedOut: (amt: number) => `−₹${formatINR(amt)} (મળેલા)`,
    paymentSentDesc: "ચૂકવણી મોકલી",
    paymentReceivedDesc: "ચૂકવણી મળી",

    // Expenses Tab
    yourExpensesTitle: "ખર્ચની નોંધ",
    searchExpensesPlaceholder: "ખર્ચ અથવા નામ શોધો...",
    filterAll: "બધા",
    filterIPaid: "મેં ચૂકવ્યા",
    filterShared: "મારા ભાગના",
    noExpensesTitle: "હજુ સુધી કોઈ ખર્ચ નોંધ્યો નથી",
    noExpensesDesc: "પહેલો ખર્ચ ઉમેરો એટલે બધાનો હિસાબ આપોઆપ થઈ જશે.",
    noMatchingExpenses: "કોઈ ખર્ચ મળ્યો નથી.",
    addFirstExpense: "પહેલો ખર્ચ ઉમેરો",
    youPaidText: (amt: number) => `તમે ₹${formatINR(amt)} ચૂકવ્યા`,
    paidByText: (name: string, amt: number) => `${name} એ ₹${formatINR(amt)} ચૂકવ્યા`,
    yourShareText: (share: number, count: number, names: string) =>
      `તમારો ભાગ: ₹${formatINR(share)} (${count}: ${names})`,
    paidForText: (names: string) => `${names} માટે ચૂકવ્યા`,
    editTitle: "સુધારો",
    deleteTitle: "કાઢી નાખો",

    // Bills Tab
    pendingBillsTitle: "મંજૂરી બાકી ચૂકવણીઓ",
    confirmedBillsTitle: "પાક્કી થયેલી રસીદો (Settled)",
    settledPairsTitle: "હિસાબ પૂર્ણ થયેલા મિત્રો (₹0)",
    rejectedBillsTitle: "નથી મળેલ / રદ થયેલ",
    noBillsTitle: "હજુ સુધી કોઈ રસીદ નથી",
    noBillsDesc: "જ્યારે કોઈ ચૂકવણી નોંધશો કે મંજૂર કરશો ત્યારે અહીં રસીદ દેખાશે.",
    youPaidStamp: "તમે ચૂકવ્યા ✓",
    receivedStamp: "મળ્યા ✓",
    pendingStamp: "મંજૂરી બાકી",
    rejectedStamp: "નથી મળ્યા",
    paidToText: (name: string) => `${name} ને ચૂકવ્યા`,
    receivedFromText: (name: string) => `${name} પાસેથી મળ્યા`,
    settledZeroText: "હિસાબ પૂર્ણ ₹0 ✓",

    // Modals
    modalAddExpense: "નવો ખર્ચ ઉમેરો",
    modalEditExpense: "ખર્ચ સુધારો",
    dateLabel: "તારીખ",
    descLabel: "વિગત (શેનો ખર્ચ?)",
    descPlaceholder: "દા.ત. ટ્રેન / રીક્ષા / ચા / જમવાનું",
    amountLabel: "રકમ (₹)",
    whoPaidLabel: "પૈસા કોણે ચૂકવ્યા?",
    whoSharedLabel: "આ ખર્ચ કોની વચ્ચે વહેંચવો છે?",
    selectAll: "બધા પસંદ કરો",
    clearAll: "ખાલી કરો",
    liveSplitHeading: (total: number, count: number, each: number) =>
      `હિસાબ: ₹${formatINR(total)} ÷ ${count} વ્યક્તિ = દરેકના ₹${formatINR(each)}`,
    liveSplitWillOwe: (names: string, each: number, payer: string) =>
      `${names} દરેક ${payer} ને ₹${formatINR(each)} આપશે (આપોઆપ +/- થશે).`,
    liveSplitSelf: "ફક્ત તમારો પોતાનો ખર્ચ (કોઈ પાસેથી લેવાના નથી).",
    saveExpenseBtn: "ખર્ચ સેવ કરો અને જણાવો",
    updateExpenseBtn: "ખર્ચ અપડેટ કરો",
    savingBtn: "સેવ થાય છે...",

    modalRecordPayment: "ચૂકવણી નોંધો",
    payerLabel: "કોણે ચૂકવ્યા? (આપનાર)",
    receiverLabel: "કોને મળ્યા? (લેનાર)",
    noteLabel: "રીત / નોંધ (વૈકલ્પિક)",
    notePlaceholder: "દા.ત. GPay / PhonePe / રોકડ",
    verificationNoticeSender:
      "તમે ચૂકવ્યું નોંધ્યા પછી સામેવાળી વ્યક્તિ 'મળ્યા ✓' દબાવશે ત્યારે જ હિસાબ પૂર્ણ ગણાશે.",
    verificationNoticeReceiver:
      "તમે પોતે લેનાર છો એટલે આ રકમ તરત જ 'ચૂકતે ✓' તરીકે નોંધાઈ જશે.",
    confirmPaidSubmitBtn: "મેં ચૂકવ્યા (મંજૂરી માટે મોકલો)",
    confirmReceivedSubmitBtn: "✓ મળ્યા તરીકે સેવ કરો",
    recordingBtn: "નોંધાય છે...",

    deleteExpenseHeading: "ખર્ચ કાઢી નાખવો છે?",
    deletePaymentHeading: "ચૂકવણી રદ કરવી છે?",
    deleteConfirmText: (label: string) =>
      `શું તમે ખરેખર ${label} કાઢી નાખવા માંગો છો? હિસાબ તરત જ અપડેટ થશે.`,
    cancelBtn: "રદ કરો",
    deleteBtn: "કાઢી નાખો",
    deletingBtn: "કાઢે છે...",

    notificationsTitle: "સૂચનાઓ",
    noMessagesText: "હજુ સુધી કોઈ સૂચના નથી.",
    retryBtn: "ફરી પ્રયાસ કરો",
    selectOnePersonErr: "ઓછામાં ઓછી એક વ્યક્તિ પસંદ કરો.",
    samePersonErr: "આપનાર અને લેનાર એક જ વ્યક્તિ ન હોઈ શકે.",
    actionFailedErr: "કામ પૂર્ણ થઈ શક્યું નહીં. ફરી પ્રયાસ કરો.",

    // Login Page
    loginWelcome: "તમારી ગ્રુપ ટ્રિપ ખાતાવહી ખોલો",
    usernameLabel: "યુઝરનેમ",
    usernamePlaceholder: "યુઝરનેમ લખો",
    passwordLabel: "પાસવર્ડ",
    signInBtn: "ખાતાવહી ખોલો",
    signingInBtn: "ખૂલે છે...",
    networkError: "નેટવર્ક ખામી — કનેક્શન તપાસો.",
    loginLanguageHint: "લૉગિન પછી ભાષા પસંદ કરવાનો પોપ-અપ આવશે (English / ગુજરાતી)",

    // Install & Push
    installAppBtn: "એપ ઇન્સ્ટોલ",
    installAppFull: "Paybhai એપ ઇન્સ્ટોલ કરો",
    installReadyHint: "૧ ક્લિકમાં મોબાઇલ એપ ઇન્સ્ટોલ કરો",
    enableAlertsTitle: "ફોન નોટિફિકેશન ચાલુ કરો",
    enableAlertsSub: "કોઈ ખર્ચ ઉમેરે કે પૈસા ચૂકવે ત્યારે તરત ફોનમાં મેસેજ મળશે",
    enableAlertsBtn: "ચાલુ કરો",
    alertsActiveText: "ફોન એલર્ટ ચાલુ છે",
    testAlertBtn: "ટેસ્ટ મેસેજ",

    // Admin Overview & Settings
    adminTotalSpent: "ગ્રુપનો કુલ ખર્ચ",
    adminTotalExpenses: "કુલ એન્ટ્રી",
    adminPendingPairs: "બાકી હિસાબ જોડી",
    adminPendingSettlements: "બધા બાકી હિસાબ (વ્યક્તિ મુજબ)",
    adminEveryoneSettled: "✓ બધાનો હિસાબ પૂર્ણ છે!",
    adminMembersSummary: "બધા સભ્યોનો સારાંશ",
    adminAllPayments: "ગ્રુપની બધી ચૂકવણીઓ",
    adminAllExpenses: "ગ્રુપના બધા ખર્ચ",
    adminSettingsTitle: "એડમિન સેટિંગ્સ",
    adminOnlySub: "ફક્ત Krishna માટે",
    backToLedger: "← પાછા જાઓ",
    manageMembersBtn: "નવા સભ્ય ઉમેરો / હટાવો",
    manageMembersTitle: "સભ્યો મેનેજ કરો (ઉમેરો / હટાવો)",
    addPersonTitle: "નવો સભ્ય ઉમેરો",
    personNameLabel: "પૂરું નામ",
    personNamePlaceholder: "દા.ત. રોહન",
    personUsernameLabel: "યુઝરનેમ (લૉગિન માટે)",
    personUsernamePlaceholder: "દા.ત. rohan",
    personPasswordLabel: "પાસવર્ડ",
    personPasswordPlaceholder: "ઓછામાં ઓછા ૪ અક્ષર",
    addPersonBtn: "+ સભ્ય ઉમેરો",
    addingPersonBtn: "ઉમેરાય છે...",
    removePersonBtn: "હટાવો",
    removingPersonBtn: "હટાવે છે...",
    resetPasswordBtn: "પાસવર્ડ બદલો",
    newPasswordPlaceholder: "નવો પાસવર્ડ",
    savePasswordBtn: "સેવ",
    removePersonConfirm: (name: string, username: string) =>
      `શું તમે ${name} (@${username}) ને હટાવવા માંગો છો? હવે તે લૉગિન કરી શકશે નહીં.`,
    memberAddedMsg: (name: string) => `${name} ઉમેરાઈ ગયા! હવે તે લૉગિન કરી શકે છે.`,
    memberRemovedMsg: (name: string) => `${name} હટાવી દેવાયા.`,
    passwordUpdatedMsg: (name: string) => `${name} નો પાસવર્ડ બદલાઈ ગયો.`,
    pendingSentFallbackTitle: "સામેવાળાની મંજૂરી બાકી હોય તેવી ચૂકવણી",
  },
} as const;

export type TranslationDict = typeof translations.en;

export function formatFormulaText(
  lang: Language,
  otherName: string,
  theyOwe: number,
  youOwe: number,
  youPaid: number,
  theyPaid: number,
  amount: number,
  kind: "toPay" | "toReceive" | "settled"
): string {
  const parts: string[] = [];
  if (lang === "gu") {
    if (kind === "toReceive") {
      if (theyOwe > 0) parts.push(`+₹${formatINR(theyOwe)} (${otherName} નો ભાગ)`);
      if (youPaid > 0) parts.push(`+₹${formatINR(youPaid)} (તમે આપ્યા)`);
      if (youOwe > 0) parts.push(`−₹${formatINR(youOwe)} (તમારો ભાગ)`);
      if (theyPaid > 0) parts.push(`−₹${formatINR(theyPaid)} (મળ્યા)`);
      return `${parts.join(" ")} = લેવાના ₹${formatINR(amount)}`;
    }
    if (kind === "toPay") {
      if (youOwe > 0) parts.push(`+₹${formatINR(youOwe)} (તમારો ભાગ)`);
      if (theyPaid > 0) parts.push(`+₹${formatINR(theyPaid)} (મળ્યા)`);
      if (theyOwe > 0) parts.push(`−₹${formatINR(theyOwe)} (${otherName} નો ભાગ)`);
      if (youPaid > 0) parts.push(`−₹${formatINR(youPaid)} (ચૂકવ્યા)`);
      return `${parts.join(" ")} = આપવાના ₹${formatINR(amount)}`;
    }
    if (theyOwe > 0) parts.push(`${otherName} નો ભાગ ₹${formatINR(theyOwe)}`);
    if (youOwe > 0) parts.push(`તમારો ભાગ ₹${formatINR(youOwe)}`);
    if (youPaid > 0) parts.push(`ચૂકવ્યા ₹${formatINR(youPaid)}`);
    if (theyPaid > 0) parts.push(`મળ્યા ₹${formatINR(theyPaid)}`);
    return parts.length ? `${parts.join(" · ")} = હિસાબ પૂર્ણ (₹0)` : "હિસાબ પૂર્ણ (₹0)";
  }

  if (kind === "toReceive") {
    if (theyOwe > 0) parts.push(`+₹${formatINR(theyOwe)} (${otherName}'s share)`);
    if (youPaid > 0) parts.push(`+₹${formatINR(youPaid)} (you sent)`);
    if (youOwe > 0) parts.push(`−₹${formatINR(youOwe)} (your share)`);
    if (theyPaid > 0) parts.push(`−₹${formatINR(theyPaid)} (received)`);
    return `${parts.join(" ")} = Receive ₹${formatINR(amount)}`;
  }
  if (kind === "toPay") {
    if (youOwe > 0) parts.push(`+₹${formatINR(youOwe)} (your share)`);
    if (theyPaid > 0) parts.push(`+₹${formatINR(theyPaid)} (received)`);
    if (theyOwe > 0) parts.push(`−₹${formatINR(theyOwe)} (${otherName}'s share)`);
    if (youPaid > 0) parts.push(`−₹${formatINR(youPaid)} (already paid)`);
    return `${parts.join(" ")} = Pay ₹${formatINR(amount)}`;
  }
  if (theyOwe > 0) parts.push(`${otherName} owed ₹${formatINR(theyOwe)}`);
  if (youOwe > 0) parts.push(`You owed ₹${formatINR(youOwe)}`);
  if (youPaid > 0) parts.push(`You paid ₹${formatINR(youPaid)}`);
  if (theyPaid > 0) parts.push(`${otherName} paid ₹${formatINR(theyPaid)}`);
  return parts.length ? `${parts.join(" · ")} = All Settled (₹0)` : "All Settled (₹0)";
}
