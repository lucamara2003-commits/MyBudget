MYBUDGET AI – VERSIONE LOCALE
- Tutte le elaborazioni sono eseguite nel browser sul dispositivo. Nessun dato viene inviato a servizi AI o server esterni.
- Il motore locale individua categorie di spesa prevalenti, segnala scostamenti rispetto agli ultimi periodi disponibili e calcola stime aritmetiche.
- Registra le entrate con importo, data e descrizione. Dopo almeno due registrazioni con descrizione uguale e importi simili, distanziate di circa 25–35 giorni, il motore segnala la ricorrenza mensile.
- Le entrate ricorrenti previste non vengono aggiunte come denaro effettivamente ricevuto: sono solo stime. Registra ogni entrata quando arriva.
- La chiave localStorage resta my-budget-v1; i dati precedenti sono compatibili. Il backup JSON precedente viene importato e le nuove proprietà mancanti sono inizializzate vuote.
- CSV comprende entrate, spese e accantonamenti.
- Per pubblicare, sostituire index.html, app.js, style.css e sw.js nel repository GitHub Pages.
