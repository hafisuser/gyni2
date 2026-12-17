export const SUPPORT_COPY = {
  fr: {
    title: 'Déposer une demande',
    intro:
      'Présentez votre besoin à l’équipe ASM. Aucun compte n’est nécessaire.',
    name: 'Nom et prénoms',
    email: 'E-mail',
    phone: 'N° de téléphone',
    message: 'Votre demande',
    attachment: 'Pièce jointe (facultatif)',
    fileHint:
      'Un fichier PDF, JPG ou PNG, 2 Mo maximum. Évitez les documents sensibles ou médicaux.',
    messageHint:
      'Expliquez votre besoin de façon concrète (10 à 5 000 caractères).',
    privacy:
      'Ces informations et l’éventuelle pièce jointe sont transmises par e-mail à l’administration ASM pour traiter votre demande. Elles ne sont pas enregistrées dans votre navigateur.',
    destination: 'Destinataire :',
    send: 'Envoyer',
    sending: 'Envoi en cours…',
    close: 'Fermer',
    remove: 'Retirer la pièce jointe',
    success:
      'Votre demande a été transmise au service d’envoi à destination de l’administration ASM. La réception en boîte mail reste soumise à la livraison de l’e-mail.',
    leave: 'Fermer et effacer les informations saisies dans cette demande ?',
    errors: {
      invalid_request: 'Vérifiez les informations du formulaire et réessayez.',
      invalid_name: 'Indiquez vos nom et prénoms (2 à 120 caractères).',
      invalid_email: 'Indiquez une adresse e-mail valide.',
      invalid_phone:
        'Indiquez un numéro de téléphone valide (7 à 15 chiffres, indicatif accepté).',
      invalid_message:
        'Votre demande doit contenir entre 10 et 5 000 caractères.',
      invalid_file:
        'Choisissez un véritable fichier PDF, JPG ou PNG non vide de 2 Mo maximum.',
      too_large: 'Le fichier ou la demande dépasse la taille autorisée.',
      forbidden:
        'L’envoi n’est pas autorisé depuis cette adresse de site. Contactez ASM directement.',
      unavailable:
        'L’envoi direct est indisponible ou pas encore configuré. Aucune transmission n’est confirmée. Vous pouvez contacter ASM à l’adresse ci-dessous.',
      rate_limited:
        'Trop de tentatives. Patientez au moins 15 minutes ou contactez ASM directement.',
      send_failed:
        'Le service e-mail n’a pas confirmé l’envoi. Vos informations sont conservées dans cette fenêtre ; vous pouvez réessayer.',
      send_uncertain:
        'La confirmation d’envoi n’a pas été reçue. Le message a peut-être été transmis. Réessayez sans modifier le formulaire pour limiter les doublons, ou contactez ASM.',
      network:
        'Connexion interrompue ou réponse du serveur invalide. L’envoi n’est pas confirmé. Vos informations restent dans cette fenêtre ; réessayez sans modification pour limiter les doublons.',
    },
  },
  en: {
    title: 'Submit a request',
    intro: 'Tell the ASM team what you need. No account is required.',
    name: 'Full name',
    email: 'Email',
    phone: 'Phone number',
    message: 'Your request',
    attachment: 'Attachment (optional)',
    fileHint:
      'One PDF, JPG or PNG file, up to 2 MB. Avoid sensitive or medical documents.',
    messageHint: 'Describe your needs clearly (10 to 5,000 characters).',
    privacy:
      'These details and any attachment are emailed to the ASM administration to process your request. They are not stored in your browser.',
    destination: 'Recipient:',
    send: 'Send',
    sending: 'Sending…',
    close: 'Close',
    remove: 'Remove attachment',
    success:
      'Your request has been accepted by the email service for the ASM administration. Inbox receipt still depends on email delivery.',
    leave: 'Close and discard the information entered in this request?',
    errors: {
      invalid_request: 'Check the form details and try again.',
      invalid_name: 'Enter your full name (2 to 120 characters).',
      invalid_email: 'Enter a valid email address.',
      invalid_phone:
        'Enter a valid phone number (7 to 15 digits; country code accepted).',
      invalid_message: 'Your request must contain 10 to 5,000 characters.',
      invalid_file:
        'Choose a genuine, non-empty PDF, JPG or PNG file up to 2 MB.',
      too_large: 'The file or request is too large.',
      forbidden:
        'Sending is not allowed from this website address. Contact ASM directly.',
      unavailable:
        'Direct sending is unavailable or not yet configured. No transmission is confirmed. You can contact ASM at the address below.',
      rate_limited:
        'Too many attempts. Wait at least 15 minutes or contact ASM directly.',
      send_failed:
        'The email service did not confirm sending. Your details remain in this window; you can try again.',
      send_uncertain:
        'Sending confirmation was not received. The message may have been sent. Retry without changing the form to limit duplicates, or contact ASM.',
      network:
        'Connection lost or invalid server response. Sending is not confirmed. Your details remain in this window; retry without changes to limit duplicates.',
    },
  },
  de: {
    title: 'Anfrage einreichen',
    intro: 'Schildern Sie dem ASM-Team Ihren Bedarf. Kein Konto erforderlich.',
    name: 'Vor- und Nachname',
    email: 'E-Mail',
    phone: 'Telefonnummer',
    message: 'Ihre Anfrage',
    attachment: 'Anhang (optional)',
    fileHint:
      'Eine PDF-, JPG- oder PNG-Datei, maximal 2 MB. Keine sensiblen oder medizinischen Unterlagen.',
    messageHint: 'Beschreiben Sie Ihren Bedarf konkret (10 bis 5.000 Zeichen).',
    privacy:
      'Diese Angaben und der mögliche Anhang werden zur Bearbeitung per E-Mail an die ASM-Verwaltung gesendet. Sie werden nicht in Ihrem Browser gespeichert.',
    destination: 'Empfänger:',
    send: 'Senden',
    sending: 'Wird gesendet…',
    close: 'Schließen',
    remove: 'Anhang entfernen',
    success:
      'Ihre Anfrage wurde vom E-Mail-Dienst für die ASM-Verwaltung angenommen. Der Eingang im Postfach hängt von der Zustellung ab.',
    leave: 'Schließen und die eingegebenen Informationen verwerfen?',
    errors: {
      invalid_request: 'Prüfen Sie das Formular und versuchen Sie es erneut.',
      invalid_name: 'Geben Sie Vor- und Nachname ein (2 bis 120 Zeichen).',
      invalid_email: 'Geben Sie eine gültige E-Mail-Adresse ein.',
      invalid_phone:
        'Geben Sie eine gültige Telefonnummer ein (7 bis 15 Ziffern, Ländervorwahl möglich).',
      invalid_message: 'Ihre Anfrage muss 10 bis 5.000 Zeichen enthalten.',
      invalid_file:
        'Wählen Sie eine echte, nicht leere PDF-, JPG- oder PNG-Datei bis 2 MB.',
      too_large: 'Die Datei oder Anfrage ist zu groß.',
      forbidden:
        'Der Versand ist von dieser Website-Adresse nicht erlaubt. Kontaktieren Sie ASM direkt.',
      unavailable:
        'Der Direktversand ist nicht verfügbar oder noch nicht eingerichtet. Eine Übermittlung ist nicht bestätigt. Kontaktieren Sie ASM über die unten angegebene Adresse.',
      rate_limited:
        'Zu viele Versuche. Warten Sie mindestens 15 Minuten oder kontaktieren Sie ASM direkt.',
      send_failed:
        'Der E-Mail-Dienst hat den Versand nicht bestätigt. Ihre Angaben bleiben in diesem Fenster erhalten.',
      send_uncertain:
        'Keine Versandbestätigung erhalten. Die Nachricht wurde möglicherweise gesendet. Versuchen Sie es ohne Änderungen erneut oder kontaktieren Sie ASM.',
      network:
        'Verbindung unterbrochen oder ungültige Serverantwort. Versand nicht bestätigt. Ihre Angaben bleiben im Fenster; versuchen Sie es ohne Änderungen erneut.',
    },
  },
  es: {
    title: 'Presentar una solicitud',
    intro: 'Explique su necesidad al equipo ASM. No necesita una cuenta.',
    name: 'Nombre y apellidos',
    email: 'Correo electrónico',
    phone: 'N.º de teléfono',
    message: 'Su solicitud',
    attachment: 'Archivo adjunto (opcional)',
    fileHint:
      'Un archivo PDF, JPG o PNG, máximo 2 MB. Evite documentos sensibles o médicos.',
    messageHint:
      'Describa su necesidad de forma concreta (10 a 5.000 caracteres).',
    privacy:
      'Estos datos y el posible archivo adjunto se envían por correo a la administración ASM para tratar su solicitud. No se guardan en su navegador.',
    destination: 'Destinatario:',
    send: 'Enviar',
    sending: 'Enviando…',
    close: 'Cerrar',
    remove: 'Quitar archivo adjunto',
    success:
      'El servicio de correo ha aceptado su solicitud para la administración ASM. La recepción en la bandeja depende de la entrega del correo.',
    leave: '¿Cerrar y descartar los datos introducidos en esta solicitud?',
    errors: {
      invalid_request: 'Revise los datos del formulario e inténtelo de nuevo.',
      invalid_name: 'Indique su nombre y apellidos (2 a 120 caracteres).',
      invalid_email: 'Indique un correo electrónico válido.',
      invalid_phone:
        'Indique un teléfono válido (7 a 15 dígitos, se admite prefijo internacional).',
      invalid_message:
        'La solicitud debe contener entre 10 y 5.000 caracteres.',
      invalid_file:
        'Elija un archivo PDF, JPG o PNG auténtico, no vacío y de hasta 2 MB.',
      too_large: 'El archivo o la solicitud supera el tamaño permitido.',
      forbidden:
        'No se permite el envío desde esta dirección web. Contacte con ASM directamente.',
      unavailable:
        'El envío directo no está disponible o no está configurado. No se confirma ninguna transmisión. Puede contactar con ASM en la dirección indicada abajo.',
      rate_limited:
        'Demasiados intentos. Espere al menos 15 minutos o contacte con ASM.',
      send_failed:
        'El servicio de correo no ha confirmado el envío. Sus datos permanecen en esta ventana.',
      send_uncertain:
        'No se recibió la confirmación. Puede que el mensaje se haya enviado. Reintente sin modificar el formulario o contacte con ASM.',
      network:
        'Conexión interrumpida o respuesta del servidor no válida. Envío no confirmado. Sus datos permanecen en la ventana; reintente sin cambios.',
    },
  },
} as const;
