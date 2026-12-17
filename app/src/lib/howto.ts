/* The guide at /howto. Keep it true: .claude/skills/update-how-to/SKILL.md says how.

   [[Save changes]] is a label of the app, by its key in el.ts. It is printed as the
   reader sees it on the button, so renaming a button renames it here too.
   A step's number is the number drawn on the picture (scripts/howto-shots.mjs). */
export interface Both { el: string; en: string }
export interface Topic {
  id: string;
  /** The folders of src/app this topic explains. Every page has to be in one: see tests/unit/howto.test.ts. */
  pages: string[];
  /** Where "Open this page" leads. */
  open?: string;
  title: Both;
  intro: Both;
  steps: Both[];
}

export const TOPICS: Topic[] = [
  {
    id: 'start', pages: ['settings'], open: '/settings',
    title: { el: 'Πρώτα βήματα', en: 'First steps' },
    intro: { el: 'Συμπληρώστε τα στοιχεία της επιχείρησης. Μόνο ο ιδιοκτήτης βλέπει αυτές τις ρυθμίσεις.', en: 'Fill in the details of your business. Only the owner sees these settings.' },
    steps: [
      { el: 'Ανοίξτε τις [[Settings]] από το μενού.', en: 'Open [[Settings]] from the menu.' },
      { el: 'Γράψτε τον [[Usual tax %]]. Μπαίνει μόνος του σε κάθε νέα προσφορά και ειδοποίηση πληρωμής.', en: 'Enter your [[Usual tax %]]. Every new quote and payment notice starts with it.' },
      { el: 'Στο [[Gone quiet after (days)]] ορίστε μετά από πόσες ημέρες χωρίς επικοινωνία θέλετε να σας θυμίζουμε έναν πελάτη.', en: 'Under [[Gone quiet after (days)]], set how long a customer may go without contact before you are reminded of them.' },
      { el: 'Γράψτε διεύθυνση, τηλέφωνο και ΑΦΜ, όπως θέλετε να τυπώνονται στα παραστατικά.', en: 'Type the address, phone and tax number as they should be printed on quotes and payment notices.' },
      { el: 'Πατήστε [[Save business]]. Κάθε ενότητα πιο κάτω έχει το δικό της κουμπί αποθήκευσης.', en: 'Press [[Save business]]. Each section further down has a save button of its own.' },
    ],
  },
  {
    id: 'contacts', pages: ['contacts', 'companies'], open: '/contacts',
    title: { el: 'Επαφές και εταιρείες', en: 'Contacts and companies' },
    intro: { el: 'Όλοι οι πελάτες σας σε μία λίστα, με το πόσο καιρό έχετε να μιλήσετε με τον καθένα.', en: 'All your customers in one list, with how long it has been since you spoke to each.' },
    steps: [
      { el: 'Πατήστε [[New contact]]. Αν το τηλέφωνο ή το email υπάρχει ήδη, θα δείτε προειδοποίηση.', en: 'Press [[New contact]]. You are warned if the phone or email is already there.' },
      { el: 'Γράψτε εδώ όνομα ή τηλέφωνο για να βρείτε κάποιον. Δεν πειράζει αν παραλείψετε τους τόνους, τα κενά ή το +30. Για τηλέφωνο χρειάζονται τουλάχιστον 3 ψηφία.', en: 'Type a name or phone number here to find somebody. Accents, spaces and +30 may be left out. A phone number needs at least 3 digits.' },
      { el: 'Περιορίστε τη λίστα με ετικέτα ή με το πώς σας βρήκαν.', en: 'Narrow the list by tag, or by how they found you.' },
      { el: 'Επιλέξτε [[Gone quiet]] για να δείτε μόνο όσους έχετε καιρό να μιλήσετε.', en: 'Tick [[Gone quiet]] to see only those you have not spoken to for a while.' },
      { el: 'Η γραμμή γεμίζει όσο περνούν οι ημέρες χωρίς επικοινωνία. Όταν γίνει κόκκινη, ήρθε η ώρα να καλέσετε.', en: 'The bar fills as days pass without contact. Once it is red, it is time to call.' },
      { el: 'Οι [[Companies]] έχουν δική τους σελίδα. Προσθέστε την εταιρεία και μετά επιλέξτε την μέσα στην επαφή.', en: '[[Companies]] have a page of their own. Add the company, then choose it on the contact.' },
    ],
  },
  {
    id: 'import', pages: ['import'], open: '/import',
    title: { el: 'Εισαγωγή από Excel', en: 'Importing from Excel' },
    intro: { el: 'Φέρτε τους πελάτες σας από ένα λογιστικό φύλλο. Χρειάζεται σύνδεση στο ίντερνετ.', en: 'Bring your customers in from a spreadsheet. This needs a connection.' },
    steps: [
      { el: 'Αν δεν έχετε ήδη λογιστικό φύλλο, πατήστε [[Download a template]] και συμπληρώστε έναν πελάτη σε κάθε γραμμή, κάτω από τις επικεφαλίδες.', en: 'If you have no spreadsheet yet, press [[Download a template]] and fill in one customer on each row, under the headings.' },
      { el: 'Αποθηκεύστε το φύλλο ως CSV, με επικεφαλίδες στην πρώτη γραμμή, και επιλέξτε το αρχείο.', en: 'Save the sheet as CSV, with headings on the first row, and choose the file.' },
      { el: 'Ελέγξτε τι είναι κάθε στήλη. Όσες δεν χρειάζεστε, αφήστε τις στο [[Leave out]].', en: 'Check what each column is. Set those you do not need to [[Leave out]].' },
      { el: 'Πατήστε το κουμπί της εισαγωγής. Όποιος έχει τηλέφωνο ή email που υπάρχει ήδη παραλείπεται, οπότε μπορείτε να την επαναλάβετε άφοβα.', en: 'Press the import button. Anybody whose phone or email is already there is skipped, so it is safe to run twice.' },
    ],
  },
  {
    id: 'contact', pages: ['contact'],
    title: { el: 'Η καρτέλα του πελάτη', en: 'A customer’s page' },
    intro: { el: 'Ό,τι έχει γίνει με έναν πελάτη και ό,τι έχετε προγραμματίσει, μαζί.', en: 'Everything that happened with a customer, and everything planned, in one place.' },
    steps: [
      { el: 'Στο κινητό, η [[Call]] ανοίγει την εφαρμογή κλήσεων με τον αριθμό έτοιμο. Μετά σημειώνετε εδώ τι είπατε. Στον υπολογιστή το κουμπί δεν εμφανίζεται.', en: 'On a phone, [[Call]] opens your calling app with the number ready. Afterwards, note here what was said. The button is not shown on a computer.' },
      { el: 'Με το [[Write]] γράφετε email ή, στο κινητό, και SMS. Ανοίγει η δική σας εφαρμογή και εκεί πατάτε αποστολή. Στον υπολογιστή το κουμπί εμφανίζεται μόνο αν ο πελάτης έχει email.', en: '[[Write]] starts an email or, on a phone, an SMS as well. Your own app opens, and you press send there. On a computer the button is shown only if the customer has an email address.' },
      { el: 'Γράψτε τι έγινε, διαλέξτε το είδος και πατήστε [[Add to timeline]]. Κάθε καταχώριση εκτός από τη σημείωση μετράει ως επικοινωνία.', en: 'Write what happened, choose the kind and press [[Add to timeline]]. Everything except a note counts as having spoken to them.' },
      { el: 'Πατήστε [[Plan a follow-up]] για να μην ξεχαστεί ο πελάτης.', en: 'Press [[Plan a follow-up]] so that the customer is not forgotten.' },
      { el: 'Από εδώ ανοίγετε ραντεβού, συμφωνία ή προσφορά με τον πελάτη ήδη συμπληρωμένο.', en: 'Start an appointment, a deal or a quote from here, with the customer already filled in.' },
    ],
  },
  {
    id: 'today', pages: ['(today)'], open: '/',
    title: { el: 'Η σελίδα «Σήμερα»', en: 'The Today page' },
    intro: { el: 'Ανοίξτε την κάθε πρωί: δείχνει τι έχετε να κάνετε και ποιον να καλέσετε.', en: 'Open it every morning: it shows what there is to do and who to call.' },
    steps: [
      { el: 'Νέα μηνύματα από τη φόρμα της ιστοσελίδας σας.', en: 'New messages from the form on your website.' },
      { el: 'Οι εργασίες σας για σήμερα και όσες καθυστέρησαν. Τσεκάρετε μία για να ολοκληρωθεί. Αν έγινε κατά λάθος, πατήστε [[Undo]].', en: 'Your tasks for today, and any that are late. Tick one to finish it. If that was a mistake, press [[Undo]].' },
      { el: 'Τα ραντεβού της ημέρας.', en: 'The appointments of the day.' },
      { el: 'Πελάτες [[Gone quiet]]. Όσοι έχουν ραντεβού ή εργασία μπροστά τους δεν εμφανίζονται. Στο κινητό, πατήστε το τηλέφωνο για να καλέσετε.', en: 'Customers who have [[Gone quiet]]. Those with an appointment or a task ahead are left out. On a phone, press the call icon to call.' },
    ],
  },
  {
    id: 'calendar', pages: ['calendar'], open: '/calendar',
    title: { el: 'Ημερολόγιο', en: 'Calendar' },
    intro: { el: 'Κλείστε και μετακινήστε ραντεβού με το ποντίκι ή με το δάχτυλο.', en: 'Book and move appointments with the mouse or a finger.' },
    steps: [
      { el: 'Πατήστε σε μια κενή ώρα, ή στο [[New appointment]].', en: 'Press an empty time, or [[New appointment]].' },
      { el: 'Σύρετε ένα ραντεβού για να το μετακινήσετε. Για άλλη εβδομάδα, κρατήστε το στην αριστερή ή δεξιά άκρη.', en: 'Drag an appointment to move it. For another week, hold it at the left or right edge.' },
      { el: 'Σύρετε την κάτω άκρη του για να αλλάξετε τη διάρκεια.', en: 'Drag its bottom edge to change how long it lasts.' },
      { el: 'Αλλάξτε ανάμεσα σε [[Week]] και [[Day]].', en: 'Switch between [[Week]] and [[Day]].' },
      { el: 'Πατήστε μια κατάσταση για να κρύψετε ή να δείξετε τα ραντεβού της.', en: 'Press a status to hide or show its appointments.' },
      { el: 'Οι εργασίες κάθε ημέρας φαίνονται πάνω από τις ώρες. Αν είναι πολλές, πατήστε τον αριθμό κάτω από τις πρώτες για να τις δείτε όλες.', en: 'The tasks of each day are shown above the hours. If there are many, press the number below the first few to see them all.' },
      { el: 'Κατεβάστε τα ραντεβού που βλέπετε, για να τα ανοίξετε σε άλλο ημερολόγιο.', en: 'Download the appointments in view, to open them in another calendar.' },
    ],
  },
  {
    id: 'appointment', pages: ['calendar'],
    title: { el: 'Ένα ραντεβού', en: 'An appointment' },
    intro: { el: 'Πατήστε ένα ραντεβού στο ημερολόγιο για να το ανοίξετε.', en: 'Press an appointment on the calendar to open it.' },
    steps: [
      { el: 'Γράψτε το όνομα του πελάτη. Αν δεν υπάρχει, τον προσθέτετε επιτόπου.', en: 'Type the customer’s name. If they are not there yet, you can add them on the spot.' },
      { el: 'Ορίστε ημέρα και ώρα. Την ημέρα τη γράφετε, π.χ. 31/12/2026, ή τη διαλέγετε από το εικονίδιο δίπλα της. Αν ο συνεργάτης έχει ήδη άλλο ραντεβού, θα δείτε προειδοποίηση.', en: 'Set the day and time. Type the day, such as 31/12/2026, or pick it with the icon beside it. You are warned if your colleague is already booked then.' },
      { el: 'Αλλάξτε την [[Status]] όταν τελειώσει. Το [[Completed]] γράφεται και στο ιστορικό του πελάτη.', en: 'Change the [[Status]] when it is over. [[Completed]] is also written on the customer’s timeline.' },
      { el: 'Με την [[Send a reminder]] ετοιμάζεται email ή, στο κινητό, και SMS με την ημέρα και την ώρα. Στο κινητό, τα εικονίδια για υπενθύμιση και διαγραφή φαίνονται και πάνω στο ραντεβού, στο ημερολόγιο.', en: '[[Send a reminder]] prepares an email or, on a phone, an SMS as well, with the day and time. On a phone, icons to send a reminder and to delete are also shown on the appointment in the calendar.' },
      { el: 'Αν ακυρώθηκε, βάλτε [[Cancelled]] αντί για διαγραφή, ώστε να μείνει στο ιστορικό.', en: 'If it was called off, choose [[Cancelled]] rather than deleting it, so that it stays in the history.' },
    ],
  },
  {
    id: 'tasks', pages: ['tasks'], open: '/tasks',
    title: { el: 'Εργασίες', en: 'Tasks' },
    intro: { el: 'Ό,τι πρέπει να γίνει, με τη σειρά που λήγει. Κάθε ομάδα δείχνει τις πρώτες 20 εργασίες και ένα κουμπί από κάτω εμφανίζει τις υπόλοιπες.', en: 'Everything there is to do, in the order it is due. Each group shows its first 20 tasks, and a button below them shows the rest.' },
    steps: [
      { el: 'Πατήστε [[New task]] και ορίστε προθεσμία, υπεύθυνο και, αν θέλετε, πελάτη.', en: 'Press [[New task]] and set when it is due, who does it and, if you like, the customer.' },
      { el: 'Τσεκάρετέ την όταν γίνει.', en: 'Tick it once it is done.' },
      { el: 'Πατήστε τον τίτλο για να την αλλάξετε.', en: 'Press the title to change it.' },
      { el: 'Για κάτι που γίνεται τακτικά, ορίστε [[Repeat]] μέσα στην εργασία. Αν θέλετε να σταματήσει μόνη της, γράψτε και πόσες φορές. Αν το αφήσετε κενό, δεν έχει τέλος. Μόλις την τσεκάρετε, εμφανίζεται η επόμενη, και όσες ημερομηνίες χάθηκαν παραλείπονται. Στο ημερολόγιο φαίνεται μόνο η τρέχουσα. Αν τη διαγράψετε, σταματά η επανάληψη.', en: 'For something done regularly, set [[Repeat]] inside the task. To have it stop by itself, enter how many times as well. Left empty, it has no end. Once you tick it, the next one appears, and any dates missed are skipped. The calendar shows only the current one. Deleting it stops the repeats.' },
    ],
  },
  {
    id: 'deals', pages: ['pipeline'], open: '/pipeline',
    title: { el: 'Συμφωνίες', en: 'Deals' },
    intro: { el: 'Κάθε πιθανή πώληση είναι μια κάρτα που προχωρά από στήλη σε στήλη.', en: 'Every possible sale is a card that moves from column to column.' },
    steps: [
      { el: 'Πατήστε [[New deal]] και γράψτε τι πουλάτε, σε ποιον και για πόσο.', en: 'Press [[New deal]] and enter what you are selling, to whom and for how much.' },
      { el: 'Σύρετε την κάρτα στην επόμενη στήλη όταν η συμφωνία προχωρήσει.', en: 'Drag the card to the next column as the deal moves on.' },
      { el: 'Στο κινητό, αλλάξτε στάδιο από τη λίστα πάνω στην κάρτα.', en: 'On a phone, change the stage from the list on the card.' },
      { el: 'Το σύνολο κάθε στήλης φαίνεται κάτω από το όνομά της και μετράει όλες τις κάρτες. Η στήλη δείχνει τις πρώτες 25 και ένα κουμπί στο τέλος της εμφανίζει τις υπόλοιπες.', en: 'What each column adds up to is shown under its name, and counts every card. The column shows the first 25 and a button at its foot shows the rest.' },
      { el: 'Στο τέλος, πηγαίνετέ την στις [[Won]] ή στις [[Lost]]. Εκεί φαίνονται όσες έκλεισαν τις τελευταίες 30 ημέρες. Τα στάδια αλλάζουν από τις [[Settings]].', en: 'In the end, move it to [[Won]] or [[Lost]]. Those show what closed in the last 30 days. Rename the stages in [[Settings]].' },
    ],
  },
  {
    id: 'quote', pages: ['sale'], open: '/sale?new=quote',
    title: { el: 'Από την προσφορά στην πληρωμή', en: 'From quote to payment' },
    intro: { el: 'Γράψτε μια προσφορά, στείλτε τη και κάντε την ειδοποίηση πληρωμής. Τα PDF βγαίνουν στη γλώσσα που βλέπετε. Δεν είναι φορολογικά παραστατικά και δεν στέλνονται στο myDATA. Στις ειδοποιήσεις πληρωμής αυτό τυπώνεται κάτω από τον αριθμό. Το επίσημο τιμολόγιο το εκδίδετε χωριστά.', en: 'Write a quote, send it and turn it into a payment notice. PDFs come out in the language you are viewing. They are not official tax documents, and are not sent to myDATA. Payment notices say so under their number. Issue the official invoice separately.' },
    steps: [
      { el: 'Διαλέξτε πελάτη. Τα στοιχεία του συμπληρώνονται από την επαφή και μπορείτε να τα διορθώσετε.', en: 'Choose the customer. Their details are filled in from the contact, and you can correct them.' },
      { el: 'Γράψτε μία γραμμή για κάθε προϊόν ή εργασία. Τα σύνολα υπολογίζονται μόνα τους.', en: 'Write one line for each product or job. The totals work themselves out.' },
      { el: 'Κατεβάστε το [[PDF]].', en: 'Download the [[PDF]].' },
      { el: 'Πατήστε [[Email]]. Στο κινητό, διαλέξτε την εφαρμογή email: το PDF είναι ήδη συνημμένο και η διεύθυνση του πελάτη αντιγραμμένη, για να την επικολλήσετε. Στον υπολογιστή κατεβαίνει το PDF και ανοίγει έτοιμο μήνυμα, όπου το επισυνάπτετε εσείς.', en: 'Press [[Email]]. On a phone, choose your mail app: the PDF is already attached and the customer’s address copied, ready to paste. On a computer, the PDF is downloaded and a ready message opens, where you attach it yourself.' },
      { el: 'Όταν συμφωνήσει ο πελάτης, πατήστε [[Accepted, make the payment notice]].', en: 'When the customer agrees, press [[Accepted, make the payment notice]].' },
    ],
  },
  {
    id: 'invoices', pages: ['sales', 'sale'], open: '/sales',
    title: { el: 'Ειδοποιήσεις και εξοφλήσεις', en: 'Payment notices and payments' },
    intro: { el: 'Όλες οι ειδοποιήσεις πληρωμής και οι προσφορές, με την κατάστασή τους.', en: 'All payment notices and quotes, with where each one stands.' },
    steps: [
      { el: 'Αλλάξτε ανάμεσα σε [[Payment notices]] και [[Quotes]].', en: 'Switch between [[Payment notices]] and [[Quotes]].' },
      { el: 'Εδώ φαίνεται πόσα σας οφείλουν συνολικά.', en: 'This is how much you are owed in all.' },
      { el: 'Όσες γράφουν [[Overdue]] έχουν περάσει την προθεσμία τους. Ανοίξτε την ειδοποίηση και πατήστε [[Mark paid]] μόλις πληρωθεί.', en: '[[Overdue]] notices are past their date. Open the notice and press [[Mark paid]] once the money is in.' },
      { el: 'Με την [[Export]] κατεβάζετε τη λίστα για τον λογιστή σας.', en: '[[Export]] downloads the list for your accountant.' },
      { el: 'Μια ειδοποίηση πληρωμής δεν διαγράφεται. Αν έγινε λάθος, ανοίξτε την και πατήστε [[Void this payment notice]]. Αν έχει πληρωμές, αφαιρέστε τις πρώτα.', en: 'A payment notice cannot be deleted. If it was a mistake, open it and press [[Void this payment notice]]. If it has payments, remove them first.' },
    ],
  },
  {
    id: 'payments', pages: ['sale'], open: '/sales',
    title: { el: 'Πληρωμή σε δόσεις', en: 'Paid in parts' },
    intro: { el: 'Όταν ο πελάτης δίνει προκαταβολή ή πληρώνει λίγα λίγα, σημειώστε κάθε ποσό στην ειδοποίηση πληρωμής.', en: 'When a customer leaves a deposit or pays bit by bit, note each amount on the payment notice.' },
    steps: [
      { el: 'Ανοίξτε την ειδοποίηση και γράψτε το ποσό στο πεδίο [[Amount paid]].', en: 'Open the notice and type the [[Amount paid]].' },
      { el: 'Διορθώστε την ημερομηνία, αν δεν πληρώθηκε σήμερα.', en: 'Correct the date if it was not paid today.' },
      { el: 'Πατήστε [[Record payment]]. Μόλις καλυφθεί όλο το ποσό, η ειδοποίηση εξοφλείται μόνη της.', en: 'Press [[Record payment]]. Once the whole amount is covered, the notice becomes paid by itself.' },
      { el: 'Εδώ φαίνεται τι μένει να πληρωθεί. Τυπώνεται και στο PDF.', en: 'This is what is left to pay. It is printed on the PDF too.' },
      { el: 'Αν κάνατε λάθος, αφαιρέστε την πληρωμή με τον κάδο. Σε εξοφλημένη ειδοποίηση, πατήστε πρώτα [[Mark unpaid]].', en: 'If you made a mistake, remove the payment with the bin. On a paid notice, press [[Mark unpaid]] first.' },
      { el: 'Με το [[Mark paid]] εξοφλείται όλο το υπόλοιπο, με σημερινή ημερομηνία.', en: '[[Mark paid]] settles everything that is left, dated today.' },
    ],
  },
  {
    id: 'official', pages: ['sale', 'sales'], open: '/sales?official=missing',
    title: { el: 'Το επίσημο τιμολόγιο', en: 'The official invoice' },
    intro: { el: 'Η ειδοποίηση πληρωμής δεν αντικαθιστά το τιμολόγιο. Σημειώστε ποιο επίσημο τιμολόγιο εκδώσατε για την καθεμία, για να μην ξεχαστεί κανένα.', en: 'A payment notice does not replace the invoice. Note which official invoice you issued for each one, so that none is forgotten.' },
    steps: [
      { el: 'Εκδώστε το τιμολόγιο στο timologio της ΑΑΔΕ ή στον πάροχό σας. Η εφαρμογή δεν το εκδίδει και δεν το στέλνει.', en: 'Issue the invoice in AADE’s timologio or with your provider. This app neither issues nor sends it.' },
      { el: 'Ανοίξτε την ειδοποίηση πληρωμής και γράψτε τον αριθμό του τιμολογίου. Γίνεται και αφού εξοφληθεί.', en: 'Open the payment notice and type the number of the invoice. You can do this after it is paid too.' },
      { el: 'Γράψτε και τον [[MARK]], τον αριθμό που έδωσε το myDATA.', en: 'Type the [[MARK]] too, the number myDATA gave it.' },
      { el: 'Πατήστε [[Save official invoice]]. Ο αριθμός και ο [[MARK]] τυπώνονται από εδώ και πέρα στο PDF της ειδοποίησης.', en: 'Press [[Save official invoice]]. From then on the number and the [[MARK]] are printed on the PDF of the notice.' },
      { el: 'Στα [[Quotes, notices]], επιλέξτε [[No official invoice]] για να δείτε όσες δεν έχουν ακόμη.', en: 'Under [[Quotes, notices]], tick [[No official invoice]] to see those still without one.' },
    ],
  },
  {
    id: 'form', pages: ['settings', 'form'], open: '/settings#form',
    title: { el: 'Φόρμα στην ιστοσελίδα σας', en: 'A form on your website' },
    intro: { el: 'Όποιος συμπληρώνει τη φόρμα εμφανίζεται στα αιτήματα.', en: 'Whoever fills in the form turns up under enquiries.' },
    steps: [
      { el: 'Στις [[Settings]], ενεργοποιήστε την αποδοχή αιτημάτων.', en: 'In [[Settings]], turn on taking enquiries.' },
      { el: 'Γράψτε τι θα βλέπει ο επισκέπτης πριν και μετά την αποστολή.', en: 'Write what visitors see before and after sending.' },
      { el: 'Πατήστε [[Save form]].', en: 'Press [[Save form]].' },
      { el: 'Στείλτε τον σύνδεσμο σε όποιον θέλετε ή δώστε τον κώδικα σε αυτόν που φτιάχνει την ιστοσελίδα σας.', en: 'Share the link with anybody, or give the code to whoever makes your website.' },
    ],
  },
  {
    id: 'enquiries', pages: ['enquiries'], open: '/enquiries',
    title: { el: 'Αιτήματα', en: 'Enquiries' },
    intro: { el: 'Κάθε αίτημα περιμένει εδώ μέχρι να το κάνετε επαφή ή να το διαγράψετε.', en: 'Each enquiry waits here until you make it a contact or delete it.' },
    steps: [
      { el: 'Ο αριθμός στο μενού δείχνει πόσα περιμένουν. Η σελίδα έχει τα 100 πιο πρόσφατα. Τα παλαιότερα εμφανίζονται όσο τακτοποιείτε αυτά.', en: 'The number in the menu shows how many are waiting. The page holds the newest 100. Older ones appear as you deal with those.' },
      { el: 'Πατήστε [[Save as new contact]]. Το μήνυμα μπαίνει στο ιστορικό της νέας επαφής. Αν ο πελάτης υπάρχει ήδη, θα σας προταθεί να το προσθέσετε εκεί.', en: 'Press [[Save as new contact]]. The message goes on the new contact’s timeline. If the customer is already there, you are offered to add it to them.' },
      { el: 'Με τη [[Delete]] φεύγουν τα ανεπιθύμητα.', en: '[[Delete]] gets rid of spam.' },
    ],
  },
  {
    id: 'team', pages: ['settings', 'join'], open: '/settings',
    title: { el: 'Συνεργάτες', en: 'Colleagues' },
    intro: { el: 'Δουλέψτε μαζί στους ίδιους πελάτες. Ό,τι αλλάζει ο ένας το βλέπουν αμέσως και οι άλλοι. Προσκλήσεις στέλνει μόνο ο ιδιοκτήτης, και νέος λογαριασμός ανοίγει μόνο από τον σύνδεσμο της πρόσκλησης.', en: 'Work on the same customers together. What one changes, the others see at once. Only the owner can invite, and a new account can only be created from the invitation link.' },
    steps: [
      { el: 'Στις [[Settings]], στην ενότητα [[Team]], γράψτε το email του συνεργάτη. Κάθε λογαριασμός έχει μία επιχείρηση, γι’ αυτό χρειάζεται email που δεν έχει ήδη δική του.', en: 'In [[Settings]], under [[Team]], type your colleague’s email. Each account has one business, so it has to be an email that does not have one already.' },
      { el: 'Επιλέξτε [[Can edit]] ή [[Can only look]].', en: 'Choose [[Can edit]] or [[Can only look]].' },
      { el: 'Πατήστε [[Invite]]. Δεν στέλνεται μόνο του μήνυμα: στείλτε εσείς τον σύνδεσμο που θα εμφανιστεί. Ισχύει για 14 ημέρες και μόνο για αυτό το email.', en: 'Press [[Invite]]. No message goes out by itself: send the link that appears. It works for 14 days, and only for that email.' },
    ],
  },
  {
    id: 'numbers', pages: ['numbers'], open: '/numbers',
    title: { el: 'Στατιστικά', en: 'Numbers' },
    intro: { el: 'Πώς πάει η δουλειά, με μια ματιά.', en: 'How business is going, at a glance.' },
    steps: [
      { el: 'Τα βασικά ποσά: ανοιχτές και κερδισμένες συμφωνίες, ποσοστό επιτυχίας και τι σας οφείλουν.', en: 'The main figures: open and won deals, how many you win, and what you are owed.' },
      { el: 'Τι έχετε σε κάθε στάδιο αυτή τη στιγμή.', en: 'What you have at each stage right now.' },
      { el: 'Τι πληρωθήκατε κάθε μήνα.', en: 'What you were paid each month.' },
      { el: 'Από πού έρχονται οι πελάτες και ποια πηγή φέρνει χρήματα. Για να μετράει σωστά, συμπληρώνετε το [[How they found you]] στις επαφές.', en: 'Where customers come from, and which source brings in money. For this to be right, fill in [[How they found you]] on your contacts.' },
    ],
  },
  {
    id: 'owed', pages: ['owed'], open: '/owed',
    title: { el: 'Ποιος σας οφείλει', en: 'Who owes you' },
    intro: { el: 'Όλοι οι πελάτες με ανεξόφλητες ειδοποιήσεις πληρωμής. Πρώτοι όσοι έχουν το μεγαλύτερο ληξιπρόθεσμο ποσό.', en: 'Every customer with unpaid payment notices. Those with the most overdue money come first.' },
    steps: [
      { el: 'Ανοίξτε τη σελίδα [[Who owes you]] από το μενού.', en: 'Open [[Who owes you]] from the menu.' },
      { el: 'Εδώ φαίνεται πόσα σας οφείλουν συνολικά και πόσα από αυτά έχουν περάσει την προθεσμία τους.', en: 'This is how much you are owed in all, and how much of it is past its due date.' },
      { el: 'Πατήστε το όνομα για να ανοίξετε την επαφή και να επικοινωνήσετε με τον πελάτη.', en: 'Press a name to open the contact and get in touch with the customer.' },
      { el: 'Πατήστε τον αριθμό για να ανοίξετε την ειδοποίηση. Μόλις πληρωθεί, πατήστε εκεί [[Mark paid]]. Ό,τι έχει πληρωθεί σε δόσεις έχει ήδη αφαιρεθεί από το ποσό. Όποιος τις εξοφλήσει όλες φεύγει από τη λίστα.', en: 'Press a number to open the notice. Once the money is in, press [[Mark paid]] there. Parts already paid are taken off the amount. Whoever has paid everything leaves the list.' },
      { el: 'Με την [[Export]] κατεβάζετε τη λίστα, μαζί με τηλέφωνα και email.', en: '[[Export]] downloads the list, with phones and emails.' },
    ],
  },
  {
    id: 'backup', pages: ['settings'], open: '/settings',
    title: { el: 'Χωρίς ίντερνετ, αντίγραφα και γλώσσα', en: 'Offline, copies and language' },
    intro: { el: 'Η εφαρμογή δουλεύει και χωρίς σύνδεση. Οι αλλαγές στέλνονται μόλις συνδεθείτε ξανά.', en: 'The app works without a connection too. Changes are sent once you are back online.' },
    steps: [
      { el: 'Σύνδεση χρειάζονται η είσοδος, τα νέα παραστατικά, το πρώτο PDF, η εισαγωγή επαφών, η διαγραφή επαφής και η λήψη αντιγράφου. Πριν από την [[Sign out]], περιμένετε να συνδεθείτε.', en: 'You do need a connection to sign in, start a quote or payment notice, make your first PDF, import or delete contacts, and download a copy. Be online before you [[Sign out]].' },
      { el: 'Πατήστε [[Download a copy]] πού και πού. Το αρχείο έχει όλα τα στοιχεία σας, γι’ αυτό φυλάξτε το καλά. Η εφαρμογή δεν μπορεί να το φορτώσει ξανά.', en: 'Press [[Download a copy]] now and then. The file holds all your data, so keep it safe. The app cannot load it back in.' },
      { el: 'Αλλάξτε γλώσσα από εδώ. Η επιλογή ισχύει για αυτή τη συσκευή.', en: 'Change the language here. The choice is kept on this device.' },
    ],
  },
];
