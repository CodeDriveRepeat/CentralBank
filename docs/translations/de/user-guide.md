# CentralBank: Arbeitsabläufe nach Rolle

CentralBank ist eine isolierte Referenzanwendung für das CentralBank Digital Token Protocol. Verwenden Sie ein frisches modulares Labor und Wegwerfidentitäten. CBDT besitzt keinen eigenen Geldwert; CentralBank wird weder von der EZB, dem Eurosystem noch einer nationalen Zentralbank ausgegeben, unterstützt oder betrieben.

Sprachen: [English](../../user-guide.md) · [Français](../fr/user-guide.md) · **Deutsch** · [Български](../bg/user-guide.md).

Die Bilder zeigen die englische Anwendung an einem isolierten Referenzgateway. Übersetzte Dokumentation bedeutet keine vollständig übersetzte Oberfläche: Die Sprachtaste wechselt Navigation und ausgewählte Beschriftungen zwischen Englisch, Französisch und Deutsch; viele Bedienfelder bleiben Englisch. Bulgarisch ist eine Dokumentationssprache. Siehe [Bildnachweis](../../images/workflows/README.md).

## Rolle auswählen

Berufliche Aufgabe und Gatewayrolle sind verschieden. Zusätzlich gelten Berechtigungen des Zugangsnachweises, ein aktiver Governance-Schlüssel und dessen erforderliche Stufe. Eine API-Berechtigung ersetzt weder Rollenprüfungen der Route noch die Berechtigung auf der Blockchain.

| Aufgabe / Gatewayrolle | Arbeitsbereich | Erlaubte Abläufe |
| --- | --- | --- |
| Referenzadministration: `ECB_ADMIN` | `Administrator workspace` | Monetary Operations, Sanctions Management, Escrow Management, Security & Keys, Audit Log, Bank Operations und Wallet Onboarding gemäß jeweiliger Berechtigung |
| Ausgabe: `NCB_OPERATOR` | `Issuance workspace` | Beobachteter Systemstatus und Monetary Operations; Ausgabe/Vernichtung benötigt jeweilige Berechtigung; Notfallsteuerung bleibt Administratoren vorbehalten |
| Bankintegration: `BANK_OPERATOR` | `Bank workspace` | Wallet-/Saldoabfrage mit `read`, signierte Überweisung mit `transfer`, Waterfall mit `waterfall`, bedingte Erstellung mit `conditional_payments` |
| PSP-Integration: `PSP_OPERATOR` | `PSP workspace` | Wallet Onboarding: Abfrage mit `read`, Registrierung mit `register_wallet` |
| Prüfung: `AUDITOR` | `Audit workspace` | Beobachteter Status mit `read`, Audit Log mit `audit_read`; sämtliche Schreibzugriffe untersagt |
| Compliance-Aufgabe | Genehmigter Administratorbereich | Sanktionen und rechtliche Treuhandfälle benötigen `ECB_ADMIN`; keine eigene `COMPLIANCE`-Berechtigung |

Navigation, Bereichskarten und Aktionen berücksichtigen Rollen und Berechtigungen. Bank-/PSP-Zugänge mit Leserechten sehen Abfragen ohne Schreibformulare. Das Gateway prüft die Autorisierung unabhängig; ausgeblendete Formulare ersetzen diese Prüfung nicht. Banken und PSPs erhalten keinen globalen Systemstatus.

`AUDITOR` bleibt strikt lesend, auch zusammen mit einer Administratorrolle oder Wildcard-Berechtigungen. Verwenden Sie für operative Aufgaben einen separat ausgestellten, genehmigten operativen Zugang. Prüfzugriff erlaubt weder Schlüsselverwaltung noch Finanzoperationen.

Die Demoidentitäten sind nur verfügbar, wenn das Gateway Wegwerfidentitäten ausdrücklich aktiviert. Fordern Sie den genehmigten Zugang bei Ihrer Institution an. Das Dashboard erstellt keine Konten, stellt keine JWTs aus und signiert keine Zahlertransaktionen.

## Anmelden und Umgebung prüfen

1. Öffnen Sie die vom Laborbetreiber genannte Adresse. Lokal: `http://localhost:3001`, nach der [Laboranleitung](../../mvp-demo-checklist.md).
2. Wählen Sie `Bearer JWT`, oder `Lab API key` ausschließlich für ein ausdrücklich aktiviertes Wegwerflabor. Geben Sie den vorhandenen Zugangsnachweis ein und wählen Sie `Sign in`. Veröffentlichen Sie niemals Zugangsdaten, auch nicht in Bildern.
3. Das Gateway prüft die Identität vor Anzeige der Bedienelemente. Prüfen Sie Institution und Rolle in der Seitenleiste. Abgelehnte, abgelaufene oder widerrufene Nachweise verursachen Fehler statt teilweise authentifizierter Sitzungen.
4. Administratoren, NCB-Bediener und Prüfer mit `read` prüfen `Total supply`, `Ledger controls`, `Latest block` und `Modular ledger`. Diese Werte sind Gatewaybeobachtungen. Nicht verfügbar bedeutet nicht fehlerfrei.
5. Wählen Sie anschließend `Logout`. Zugangsdaten bleiben bis dahin im Sitzungsspeicher dieses Tabs; lassen Sie gemeinsam genutzte Browser nicht angemeldet unbeaufsichtigt. Institutionelles mTLS und Anfragesignierung gelten weiterhin am konfigurierten Gateway/Eingang.

![Anmeldung mit Nachweistyp und leerem Zugangsfeld](../../images/workflows/sign-in.png)

Englische Anmeldung ohne sichtbare Zugangsdaten.

![Administratorübersicht mit beobachteter Menge und Steuerung](../../images/workflows/overview.png)

Isoliertes englisches Labor; Reserve-, HSM- und Rotationsmetriken sind nicht verfügbar.

![NCB-Bereich mit erlaubtem Ausgabeablauf](../../images/workflows/ncb-dashboard.png)

Ausgabeaufgaben ohne Notfallsteuerung.

![Bankbereich mit erlaubter Operationskarte](../../images/workflows/bank-dashboard.png)

Banksitzungen prüfen erlaubte Walletdaten statt globalem Verwaltungsstatus.

![PSP-Bereich mit Walletaufnahme](../../images/workflows/psp-dashboard.png)

Auf genehmigte Aufnahme- und Leserechte begrenzt.

![Lesender Prüfbereich mit Status und Auditnavigation](../../images/workflows/auditor-dashboard.png)

Keine operativen Schreibelemente, auch bei kombinierten Rollen.

## Administrator: Token ausgeben oder vernichten

Beträge sind ganze **kleinste Einheiten des konfigurierten Profils**. Bei `eurosystem-reference` bedeutet `100` EUR 1,00, nicht 100 ganze Währungseinheiten. Prüfen Sie das Profil; nicht jede Bereitstellung verwendet EUR. Vernichten reduziert die Gesamtmenge und lässt sich nicht automatisch rückgängig machen.

1. Öffnen Sie `Monetary Operations`. Prüfen Sie Zielwalletregistrierung, Saldo, Haltekapazität und aktuelle Ledgersteuerung.
2. Für `Mint CBDT`: `Recipient address` und `Amount in minor units`. Für `Burn CBDT`: `Source address` und Betrag in kleinsten Einheiten.
3. Wählen Sie die Aktion, prüfen Sie Adresse und Betrag, geben Sie eine nicht sensible Begründung ein und wählen Sie `Confirm`. `Cancel` oder Escape bricht vor dem Absenden ab. Während `Submitting…` weder schließen noch erneut senden.
4. Warten Sie auf die Gatewaybestätigung. Bewahren Sie Transaktionshash und bestätigten Block auf; öffnen Sie `Receipt diagnostics` nur bei Bedarf. Die Begründung wird nur aufgezeichnet, wenn der Endpunkt Grund, Begründung oder Rechtsgrundlage unterstützt.
5. Öffnen Sie die Übersicht erneut und lesen Sie die betroffene Wallet über den institutionellen Client. Ausgabe erhöht Saldo und Gesamtmenge exakt um den Betrag, Vernichten senkt beide. Eine Ablehnung ist keine erfolgreiche Ausgabe.

![Ausgabe, Vernichtung und Notfallsteuerung](../../images/workflows/monetary-operations.png)

Alle Aktionen verwenden dasselbe modulare Ledger.

![Ausdrücklicher Bestätigungsdialog mit Begründung](../../images/workflows/confirmation.png)

Ziel und Betrag prüfen; ein Dialog ist noch keine abgeschlossene Transaktion.

NCB-Bediener folgen denselben Schritten in `Monetary Operations`, sofern `mint` und/oder `burn` vorliegen. Sie sehen keine Notfallpause oder Wiederaufnahme. Ein Zugang nur mit Ausgaberecht sieht kein Vernichtungsformular.

![NCB-Ausgabe und Vernichtung ohne Notfallsteuerung](../../images/workflows/ncb-operations.png)

Dieselben bestätigten Ledgeroperationen mit engeren Rechten.

## Compliance: sperren und entsperren

1. Öffnen Sie mit genehmigtem `ECB_ADMIN`-Zugang `Sanctions Management`.
2. Geben Sie unter `Freeze account` die genaue `Account address` ein, wählen Sie die Aktion, nennen Sie den genehmigten Grund und bestätigen Sie.
3. Bewahren Sie Bestätigung/Beleg auf und prüfen Sie über den institutionellen Client, dass eine Überweisung aus der Wallet abgewiesen wird. Eine Sperre erhält Salden und beschlagnahmt keine Mittel.
4. Entfernen Sie eine genehmigte Einschränkung über `Unfreeze account`, prüfen und bestätigen Sie das Ziel. Prüfen Sie danach die Zulässigkeit anhand des Ledgers und verbleibender Kontrollen.

![Sperren und Entsperren im Sanktionsbereich](../../images/workflows/sanctions.png)

Es gibt keine verbindliche Sanktionsstatussuche. Die Eingabe einer Adresse beweist weder Sperre noch Freigabe.

## Compliance: rechtlichen Treuhandfall verwalten

Rechtliche Treuhandfälle sind von bedingten Bankzahlungen getrennt. Die Einrichtung fixiert Quelle, Begünstigten und Betrag. Die Freigabe sendet den Fallbetrag an diesen Begünstigten; Vernichten senkt die Gesamtmenge. Wählen Sie vor dem Absenden den genehmigten Ausgang.

1. Öffnen Sie `Escrow Management` mit genehmigtem `ECB_ADMIN`. Geben Sie bei `Place escrow` `Account address`, `Beneficiary address`, `Amount in minor units` und `Expiry` in Unixsekunden ein (`0` ohne Ablauf).
2. Wählen Sie `Place escrow`, nennen Sie im Dialog die genehmigte Rechtsgrundlage und bestätigen Sie. Speichern Sie die zurückgegebene `Escrow ID`. Sie ist für weitere Falloperationen erforderlich; die Quelladresse ersetzt sie nicht.
3. Geben Sie die ID in `Case ID to inspect` ein, dann `Read escrow case`. Prüfen Sie Quelle, Begünstigten, Betrag und aktiven Zustand. `Read escrow` zeigt hingegen das Kontoaggregat.
4. Geben Sie zur Freigabe unter `Release escrow` Ursprungskonto, ursprünglichen fixierten Begünstigten und gespeicherte Fall-ID ein. Prüfen und bestätigen Sie. Abweichende Quelle oder Begünstigter müssen abgelehnt werden.
5. Für rechtlich genehmigte Vernichtung verwenden Sie stattdessen `Burn escrow` mit Ursprungskonto und ID; prüfen und bestätigen Sie. Versuchen Sie nicht beide Ausgänge. Ein abgeschlossener Fall kann nicht erneut ausgezahlt oder vernichtet werden.
6. Lesen Sie den Fall erneut und prüfen Sie Zustand und Salden. Freigabe verschiebt Verwahrung bei unveränderter Gesamtmenge; Vernichtung senkt die Gesamtmenge um den Fallbetrag. Bewahren Sie ID und Beleg in der genehmigten Fallakte auf.

![Fallsuche, Einrichtung, Freigabe und Vernichtung](../../images/workflows/escrow.png)

Verwenden Sie undurchsichtige Rechtsreferenzen statt vertraulichem Fallinhalt.

## Administrator: Ledger pausieren und wieder aufnehmen

1. Wählen Sie in `Monetary Operations` `Pause transfers and issuance`. Prüfen, begründen und bestätigen Sie. Prüfen Sie anschließend `Paused` in der Übersicht.
2. Prüfen Sie, dass Überweisungen, Ausgabe und Vernichtung während der globalen Pause abgewiesen werden. Controllerspezifische Ausgabepausen bleiben eigenständige Kontrollen.
3. Nach Vorfallsbehebung und genehmigter Wiederaufnahme wählen Sie `Propose ledger resume` und bestätigen. Die Aktion `unpause_proposed` protokolliert nur einen Vorschlag. Das Ledger muss `Paused` bleiben.
4. Wählen Sie `Confirm ledger resume` nur mit entsprechender Abschlussberechtigung. Das Gateway verwendet seinen separat konfigurierten Wiederaufnahmesignierer auf der Blockchain; ein anderer Browserbenutzer allein schafft keine zweite Autorität.
5. Prüfen Sie `Active` und danach eine zulässige Operation. Fehlende oder identische Wiederaufnahmeautorität muss scheitern. Globale Wiederaufnahme hebt unabhängige Controllerpausen, Sanktionen oder Haltelimits nicht auf.

![Bestätigter Vorschlag ohne abgeschlossene Wiederaufnahme](../../images/workflows/recovery-proposed.png)

Die Vorschlagsbestätigung beweist keine Wiederaufnahme. Beide Administratoraktionen verwenden unterschiedliche Autoritäten auf der Blockchain.

## Administrator: Schlüssel prüfen und widerrufen

1. Öffnen Sie `Security & Keys` und prüfen Sie `Registered keys`: ID, Eigentümer, Rolle, Aktivität und Ablauf.
2. Prüfen Sie vor Widerruf exakten Schlüssel und genehmigten Grund; organisieren Sie Ersatzzugang nach institutionellem Verfahren. Widerruf des aktiven Sitzungsschlüssels kann dessen Zugang entziehen.
3. Geben Sie `Key ID` unter `Revoke key` ein, wählen Sie die Aktion, nennen Sie den Grund und bestätigen Sie.
4. Prüfen Sie das aktualisierte Register und dass an den widerrufenen Schlüssel gebundene Nachweise abgelehnt werden. Bewahren Sie Bestätigung und zugehörige Auditbelege auf.

![Prozesslokales Schlüsselregister und Widerrufsformular](../../images/workflows/security.png)

Das Register ist prozesslokale Referenzmetadaten. Die Seite bietet weder HSM-Telemetrie noch Schlüsselrotation oder dauerhafte verteilte Schlüsselverwaltung.

## Audit: eine Operation nachvollziehen

1. Melden Sie sich mit genehmigtem `AUDITOR` und `audit_read` an; öffnen Sie `Audit Log` aus `Audit workspace`. Genehmigte Administratoren mit `audit_read` können diese Ansicht ebenfalls nutzen.
2. Prüfen Sie `Audit events`. Geben Sie exakte `Action` und/oder `Correlation ID` ein, dann `Apply filters`. Ein leeres Feld lässt den jeweiligen Filter aus.
3. Verwenden Sie `Next page` / `Previous page` für Seiten mit 25 Einträgen. Vergleichen Sie Akteur, Aktion, Ressource, Ergebnis und Korrelation mit dem Finanzbeleg. Ein Fehler belegt Ablehnung, nicht Abwicklung.
4. Lesen Sie `Audit summary` für Gesamtzahlen. Dokumentieren Sie Abfrageumfang und Prüfzeit mit genehmigten Auszügen.
5. Ein Lesefehler bedeutet unvollständige Belege. Diese Ansicht liest nur das aktuelle lokale Gatewayprotokoll, keine rotierten Archive und kein unveränderliches verteiltes Archiv.

![Auditfilter, Ereignisse, Seiten und Zusammenfassung](../../images/workflows/audit.png)

Englisches isoliertes Beispiel; keine Compliance-Zertifizierung.

## PSP: Wallet aufnehmen und prüfen

1. Öffnen Sie aus `PSP workspace` `Wallet Onboarding`. Mit `read` geben Sie `Wallet address` ein und wählen `Inspect wallet` für Registermetadaten und Saldo.
2. Mit `register_wallet` geben Sie `New wallet address` ein, wählen `Wallet type`, erfassen `KYC hash (bytes32)` und gegebenenfalls `Linked settlement address`. Typen: `INDIVIDUAL`, `MERCHANT`, `PSP`, `NCB`, `BANK`. Verwenden Sie einen Hash, niemals persönliche Originaldokumente.
3. Wählen Sie `Register wallet`, prüfen Sie Ziel/Typ/Verknüpfung, geben Sie die genehmigte Begründung an und bestätigen Sie. Bewahren Sie den Transaktionsbeleg auf.
4. Prüfen Sie neue Wallet, Typ, Aktivierung, Haltelimit und Verknüpfung vor Finanzierung. Ohne verknüpfte Abwicklungsadresse gilt Selbstverknüpfung; diese allein schafft keine nutzbare Abwicklungsroute.

![Walletabfrage und genehmigte Registrierungsfelder](../../images/workflows/wallet-onboarding.png)

Nur mit Registrierungsrecht erscheint das Formular; lesende PSP-Sitzungen behalten Abfragen.

## Bank: prüfen, überweisen und bedingte Zahlung erstellen

Beträge bleiben ganze kleinste Einheiten. Signieren Sie im autorisierten Zahlerclient und übergeben Sie die signierte Transaktion an das Dashboard. Niemals privaten Schlüssel oder Wiederherstellungsphrase eingeben. Die institutionelle Anmeldung ist keine Ausgabegenehmigung des Zahlers.

1. Öffnen Sie aus `Bank workspace` `Bank Operations`. Mit `read` geben Sie `Wallet address` ein, dann `Inspect wallet`, um Quelle, Ziel, Saldo, Aktivierung und Abwicklungsverknüpfung zu prüfen.
2. Mit `transfer` füllen Sie `Relay signed transfer`: `Payer address`, `Recipient address`, `Amount in minor units`, `Payer-signed transaction`. Die Signatur muss tatsächliche Chain, Ledger, Methode, Empfänger und Betrag binden. Prüfen und bestätigen Sie die Weiterleitung. Prüfen Sie bestätigte Belastung/Gutschrift bei unveränderter Gesamtmenge. Limitüberschüsse können zur registrierten Abwicklungsadresse fließen; prüfen Sie alle betroffenen Salden.
3. Mit `waterfall` geben Sie `Wallet to sweep` unter `Execute waterfall` ein; prüfen und bestätigen Sie. Prüfen Sie zulässige verknüpfte Route und aggregierte Werterhaltung. Ungültige Verknüpfung oder Kapazität muss ohne Teilbewegung scheitern.
4. Mit `conditional_payments` holen Sie zuvor die erforderliche Zahlerfreigabe für ConditionalPayments über den autorisierten SDK/Client ein. Das Dashboard erstellt diese Freigabe nicht. Wählen Sie vor dem Signieren im Zahlerclient eine neue Operations-ID (UUID). Beschaffen Sie die vom Zahler signierte Erstellungstransaktion, die an dieselbe UUID und die exakten Zahlungsfelder gebunden ist.
5. Füllen Sie `Create conditional payment`: `Payer address`, `Payee address`, `Amount in minor units`, `Condition type`, `Condition data hash (bytes32)`, `Expiry (future Unix seconds)`, optionale `Arbiter address`, `Operation ID (UUID used when signing)` und `Payer-signed transaction`. Geben Sie exakt die bereits durch die Zahlersignatur gebundene UUID ein; eine andere Operations-ID macht die Anfrage ungültig. Bedingungen: `DELIVERY`, `TIME_LOCK`, `MILESTONE`, `ORACLE`, `MULTI_SIG`; wählen Sie die vom genehmigten Ablauf unterstützte. Prüfen, bestätigen und speichern Sie Zahlungs-ID und Beleg.
6. Mit `read` geben Sie `Conditional payment ID` ein und wählen `Inspect payment`, um Zahler, Empfänger, Betrag und Lebenszyklus zu prüfen. Lieferbestätigung, Freigabe, Stornierung/Erstattung, Streitfall und Entscheidung erfolgen weiter über [SDK/API](../../../sdk/README.md) mit den erforderlichen signierenden Akteuren. Prüfen Sie finale Verwahrung/Auszahlung und Ablehnung doppelter oder unberechtigter Übergänge. Eine bedingte Zahlungs-ID ist keine rechtliche Treuhandfall-ID.
7. Behalten Sie für dieselbe beabsichtigte Schreibwiederholung Nutzdaten und Idempotenzschlüssel bei. Verwenden Sie bei bedingter Erstellung dieselbe signierte Operations-UUID und dieselben Zahlungsfelder erneut; eine neue Zahlung erfordert eine neue UUID und eine neu autorisierte Signatur. Prüfen Sie bei ungewisser Zustellung Beleg/Zustand, bevor Sie eine weitere Operation erstellen. Replay-/Idempotenzzustand ist begrenzt und prozesslokal; keine Garantie nach Neustart oder zwischen mehreren Replikaten.

![Bankabfrage, signierte Weiterleitung, Waterfall und bedingte Erstellung](../../images/workflows/bank-operations.png)

Formulare nur gemäß Berechtigung; lesende Bankzugänge behalten Abfragen. Das Dashboard leitet Zahlerautorisierung weiter, ohne selbst für den Zahler zu signieren. Siehe [API-Anleitung](../../../api/README.md) und [ausführbare Laboranleitung](../../mvp-demo-checklist.md).

## Fehler und Abschlussprüfungen

Bewahren Sie bei Fehlern nicht sensible Fehlermeldung und Korrelations-ID auf, prüfen Sie Gateway-/Chainzustand und kontaktieren Sie den Betreiber. Authentifizierung benötigt gültige aktive Nachweise; Autorisierung benötigt genehmigte Rolle, Berechtigung und Schlüsselstufe. Warten Sie bei Ratenbegrenzung das Zeitfenster ab, statt die Kontrolle abzuschalten. Korrigieren Sie ungültige Eingaben vor erneutem Senden. Klick, Vorschlag oder nicht verfügbares Statusfeld beweisen keinen Erfolg.

Prüfen Sie zum Abschluss Beleg, beabsichtigte Salden/Gesamtmenge oder Fall-/Kontrollzustand sowie vorhandene Auditbelege. Melden Sie sich ab und bewahren Sie Unterlagen genehmigt auf. [Abnahme der Rollenbereiche](../../dashboard-rbac-acceptance.md), [MVP-Anforderungen](../../mvp-requirements.md), [Abnahmefälle](../../mvp-acceptance.md) und [aktuelle Belege](../../modular-cutover-evidence-2026-12-27.md) definieren geprüftes Referenzverhalten. Produktionssignierung, verteilte Dauerhaftigkeit, institutioneller Eingang und unabhängige Prüfung benötigen weitere Qualifizierung.
