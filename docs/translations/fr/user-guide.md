# CentralBank : parcours par rôle

CentralBank est une application de référence isolée du CentralBank Digital Token Protocol. Utilisez un nouveau laboratoire modulaire et des identités jetables. CBDT n'a pas de valeur monétaire intrinsèque ; CentralBank n'est ni émis, ni approuvé, ni exploité par la BCE, l'Eurosystème ou une banque centrale nationale.

Langues : [English](../../user-guide.md) · **Français** · [Deutsch](../de/user-guide.md) · [Български](../bg/user-guide.md).

Les captures montrent l'application anglaise connectée à une passerelle isolée. La documentation traduite ne signifie pas que toute l'interface est traduite : le bouton de langue alterne la navigation et certains libellés en anglais, français et allemand ; de nombreux champs restent anglais. Le bulgare est une langue de documentation. Voir la [provenance des captures](../../images/workflows/README.md).

## Choisir son rôle

Responsabilité professionnelle et rôle de passerelle sont distincts. L'accès exige aussi les permissions du justificatif, une clé de gouvernance active et son niveau applicable. Une permission API ne remplace ni les contrôles de rôle ni l'autorité sur la chaîne.

| Responsabilité / rôle | Espace | Parcours autorisés |
| --- | --- | --- |
| Administration : `ECB_ADMIN` | `Administrator workspace` | Monetary Operations, Sanctions Management, Escrow Management, Security & Keys, Audit Log, Bank Operations et Wallet Onboarding, selon chaque permission |
| Émission : `NCB_OPERATOR` | `Issuance workspace` | État observé et Monetary Operations ; formulaires selon `mint`/`burn` ; contrôles d'urgence réservés à l'administration |
| Banque : `BANK_OPERATOR` | `Bank workspace` | Recherche portefeuille/solde avec `read`, transfert signé avec `transfer`, waterfall avec `waterfall`, création conditionnelle avec `conditional_payments` |
| PSP : `PSP_OPERATOR` | `PSP workspace` | Recherche avec `read`, enregistrement avec `register_wallet` dans Wallet Onboarding |
| Audit : `AUDITOR` | `Audit workspace` | État observé avec `read`, Audit Log avec `audit_read` ; toutes les écritures refusées |
| Conformité (responsabilité) | Espace administratif approuvé | Sanctions et séquestre juridique exigent `ECB_ADMIN` ; aucun droit distinct `COMPLIANCE` |

Navigation, cartes et actions suivent rôles et permissions. Les justificatifs bancaires/PSP en lecture seule affichent les recherches sans formulaires d'écriture. La passerelle applique indépendamment l'autorisation ; masquer un formulaire ne remplace pas ces contrôles. Banque et PSP n'obtiennent pas l'état global.

`AUDITOR` reste strictement en lecture seule, même combiné à un rôle administratif ou des permissions génériques. Utilisez un justificatif opérationnel distinct et approuvé pour les opérations. L'audit n'autorise ni administration des clés ni opérations financières.

Les identités de démonstration ne sont disponibles que si la passerelle active explicitement ce mode jetable. Demandez l'accès approuvé à votre administrateur. Le tableau de bord ne crée pas de comptes, n'émet pas de JWT et ne signe pas les transactions du payeur.

## Se connecter et vérifier l'environnement

1. Ouvrez l'adresse fournie par l'opérateur. Localement : `http://localhost:3001`, après la [procédure du laboratoire](../../mvp-demo-checklist.md).
2. Choisissez `Bearer JWT`, ou `Lab API key` seulement dans un laboratoire jetable explicitement activé. Saisissez le justificatif existant puis `Sign in`. Ne publiez aucun identifiant, y compris dans les captures.
3. La passerelle vérifie l'identité avant d'afficher les contrôles. Vérifiez institution et rôle dans la barre latérale. Un justificatif refusé, expiré ou révoqué produit une erreur, pas une session partiellement authentifiée.
4. Administrateur, opérateur NCB ou auditeur avec `read` : consultez `Total supply`, `Ledger controls`, `Latest block`, `Modular ledger`. Ce sont des observations ; indisponible ne signifie pas sain.
5. Terminez par `Logout`. Les identifiants restent dans le stockage de session de l'onglet jusqu'à déconnexion ; ne laissez pas un navigateur partagé connecté sans surveillance. mTLS institutionnel et signature des requêtes restent exigés au point d'entrée configuré.

![Connexion avec sélecteur et champ vide](../../images/workflows/sign-in.png)

Écran anglais, sans identifiant visible.

![Vue administrateur avec offre et contrôles observés](../../images/workflows/overview.png)

Laboratoire isolé ; réserves, HSM et rotations indisponibles.

![Espace NCB avec parcours d'émission autorisé](../../images/workflows/ncb-dashboard.png)

Fonctions d'émission sans contrôles d'urgence.

![Espace bancaire et carte d'opérations autorisées](../../images/workflows/bank-dashboard.png)

Les sessions bancaires consultent les portefeuilles autorisés, pas l'état administratif global.

![Espace PSP avec intégration de portefeuille](../../images/workflows/psp-dashboard.png)

Accès limité aux permissions approuvées d'intégration et de lecture.

![Espace d'audit en lecture seule avec état et navigation](../../images/workflows/auditor-dashboard.png)

Aucune écriture opérationnelle, même avec des rôles combinés.

## Administrateur : émettre ou détruire

Les montants sont des entiers en **unités mineures du profil configuré**. Pour `eurosystem-reference`, `100` signifie EUR 1,00 et non 100 unités entières. Vérifiez le profil ; EUR n'est pas universel. La destruction réduit l'offre sans annulation automatique.

1. Ouvrez `Monetary Operations`. Vérifiez enregistrement du portefeuille cible, solde, capacité et contrôles du registre.
2. Pour `Mint CBDT`, renseignez `Recipient address` et `Amount in minor units`. Pour `Burn CBDT`, renseignez `Source address` et le montant mineur.
3. Sélectionnez l'opération, vérifiez adresse/montant, saisissez une justification non sensible et `Confirm`. `Cancel` ou Échap abandonne avant envoi. Ne fermez ni ne renvoyez pendant `Submitting…`.
4. Attendez l'accusé de la passerelle ; conservez hash et bloc confirmé. Développez `Receipt diagnostics` au besoin. La justification n'est enregistrée que si le point de terminaison accepte motif, justification ou base juridique.
5. Revenez à la vue d'ensemble et lisez le portefeuille via le client institutionnel. Émission : offre et solde augmentent du montant ; destruction : ils diminuent. Un refus n'est pas une émission réussie.

![Émission, destruction et contrôles d'urgence](../../images/workflows/monetary-operations.png)

Toutes les actions utilisent le même registre modulaire.

![Confirmation explicite avec justification obligatoire](../../images/workflows/confirmation.png)

Vérifiez cible et montant ; une boîte de dialogue n'est pas une transaction terminée.

Les opérateurs NCB suivent les mêmes étapes dans `Monetary Operations` avec `mint` et/ou `burn`. Ils n'ont pas les contrôles de suspension/reprise d'urgence. Un justificatif limité à l'émission n'affiche pas la destruction.

![Émission et destruction NCB sans urgence](../../images/workflows/ncb-operations.png)

Mêmes opérations confirmées, accès plus étroit.

## Conformité : geler et dégeler

1. Avec l'accès `ECB_ADMIN` approuvé, ouvrez `Sanctions Management`.
2. Dans `Freeze account`, saisissez exactement `Account address`, sélectionnez l'action, donnez le motif autorisé et confirmez.
3. Conservez accusé/récépissé et vérifiez via le client institutionnel le refus d'un transfert du portefeuille affecté. Le gel conserve les soldes ; il ne confisque pas les fonds.
4. Pour lever une restriction autorisée, utilisez `Unfreeze account`, vérifiez et confirmez la cible. Vérifiez ensuite l'admissibilité et les autres contrôles restants.

![Contrôles de gel et dégel](../../images/workflows/sanctions.png)

Aucune recherche faisant autorité sur l'état des sanctions n'est fournie. Saisir une adresse ne prouve ni gel ni absence de restriction.

## Conformité : gérer un dossier de séquestre

Le séquestre juridique est distinct du paiement conditionnel bancaire. Le placement fixe source, bénéficiaire et montant. La libération envoie ce montant au bénéficiaire fixé ; la destruction réduit l'offre. Choisissez l'issue autorisée avant l'envoi.

1. Ouvrez `Escrow Management` avec `ECB_ADMIN`. Dans `Place escrow`, entrez `Account address`, `Beneficiary address`, `Amount in minor units`, `Expiry` en secondes Unix (`0` sans expiration).
2. Sélectionnez `Place escrow`, indiquez la base juridique autorisée dans la confirmation et confirmez. Conservez l'`Escrow ID` retourné, obligatoire ensuite ; l'adresse source ne le remplace pas.
3. Saisissez l'ID dans `Case ID to inspect`, puis `Read escrow case`. Vérifiez source, bénéficiaire, montant et état actif. `Read escrow` affiche plutôt l'agrégat du compte.
4. Pour libérer : compte d'origine, bénéficiaire fixé d'origine et ID conservé dans `Release escrow`. Vérifiez puis confirmez. Une source ou un bénéficiaire différent doit être refusé.
5. Pour une destruction juridiquement autorisée, utilisez plutôt `Burn escrow` avec compte d'origine et ID, puis vérifiez et confirmez. Ne tentez pas les deux issues. Un dossier terminal ne peut plus être payé ou détruit.
6. Relisez le dossier et vérifiez état et soldes. Libération : garde déplacée, offre totale inchangée. Destruction : offre réduite du montant du dossier. Conservez ID et récépissé dans le dossier approuvé.

![Recherche de dossier, placement, libération et destruction](../../images/workflows/escrow.png)

Utilisez des références juridiques opaques, pas de contenu confidentiel.

## Administrateur : suspendre et rétablir le registre

1. Dans `Monetary Operations`, sélectionnez `Pause transfers and issuance`. Vérifiez, justifiez, confirmez. Vérifiez ensuite `Paused` dans la vue d'ensemble.
2. Vérifiez le refus des transferts, émissions et destructions pendant la suspension globale. Les suspensions propres aux contrôleurs restent distinctes.
3. Après résolution de l'incident et approbation, sélectionnez `Propose ledger resume` et confirmez. L'action `unpause_proposed` ne consigne qu'une proposition. Le registre doit rester `Paused`.
4. Utilisez `Confirm ledger resume` seulement si autorisé à terminer. La passerelle utilise le signataire de reprise distinct configuré sur la chaîne ; changer d'utilisateur du navigateur ne crée pas une seconde autorité.
5. Vérifiez `Active` puis une opération admissible. Une autorité absente ou identique doit échouer. La reprise globale ne supprime pas les suspensions indépendantes, sanctions ou limites de détention.

![Proposition reconnue sans reprise terminée](../../images/workflows/recovery-proposed.png)

L'accusé de proposition ne prouve pas la reprise. Les deux contrôles administratifs utilisent des autorités distinctes sur la chaîne.

## Administrateur : examiner et révoquer une clé

1. Ouvrez `Security & Keys` ; examinez `Registered keys` : ID, propriétaire, rôle, activité, expiration.
2. Vérifiez clé exacte et motif autorisé ; organisez un accès de remplacement selon la procédure institutionnelle. Révoquer la clé de la session peut retirer son accès.
3. Saisissez `Key ID` sous `Revoke key`, sélectionnez, fournissez le motif et confirmez.
4. Examinez le registre actualisé et vérifiez le refus des justificatifs liés à la clé révoquée. Conservez accusé et audit correspondant.

![Registre local au processus et révocation](../../images/workflows/security.png)

Cette page ne fournit ni télémétrie HSM, ni rotation, ni administration distribuée durable des clés.

## Audit : retracer une opération

1. Connectez-vous avec `AUDITOR` approuvé et `audit_read`, puis ouvrez `Audit Log` depuis `Audit workspace`. Les administrateurs approuvés avec `audit_read` disposent aussi de cette vue.
2. Examinez `Audit events`. Entrez `Action` exacte et/ou `Correlation ID`, puis `Apply filters`. Laissez un champ vide pour omettre le filtre.
3. `Next page` / `Previous page` parcourt des pages de 25. Comparez acteur, action, ressource, résultat, corrélation au récépissé financier. Un échec prouve un refus, pas un règlement.
4. Consultez `Audit summary` pour les totaux agrégés. Conservez périmètre et heure de revue avec tout extrait approuvé.
5. Une erreur de lecture signifie des preuves incomplètes. L'interface lit le journal local courant, sans archives après rotation ni archive distribuée immuable.

![Filtres, événements, pagination et résumé d'audit](../../images/workflows/audit.png)

Exemple anglais isolé, sans valeur de certification de conformité.

## PSP : enregistrer et examiner un portefeuille

1. Depuis `PSP workspace`, ouvrez `Wallet Onboarding`. Avec `read`, saisissez `Wallet address`, puis `Inspect wallet` pour métadonnées et solde.
2. Avec `register_wallet`, entrez `New wallet address`, choisissez `Wallet type`, indiquez `KYC hash (bytes32)` et si applicable `Linked settlement address`. Types : `INDIVIDUAL`, `MERCHANT`, `PSP`, `NCB`, `BANK`. Fournissez un hash, jamais des documents personnels bruts.
3. Sélectionnez `Register wallet`, vérifiez cible/type/lien, justifiez et confirmez. Conservez le récépissé.
4. Examinez le nouveau portefeuille : type, activation, limite, lien avant financement. Sans destination liée, le portefeuille se lie à lui-même ; cela ne garantit pas un routage de règlement utilisable.

![Recherche et champs d'enregistrement autorisés](../../images/workflows/wallet-onboarding.png)

Formulaire réservé à la permission d'enregistrement ; un PSP en lecture seule conserve la recherche.

## Banque : examiner, transférer et créer un paiement conditionnel

Montants entiers en unités mineures. Signez dans le client autorisé du payeur, puis fournissez la transaction signée au tableau de bord. N'entrez jamais de clé privée ou phrase de récupération. La connexion institutionnelle n'autorise pas la dépense du payeur.

1. Depuis `Bank workspace`, ouvrez `Bank Operations`. Avec `read`, saisissez `Wallet address`, puis `Inspect wallet` pour vérifier source, destination, solde, activation et lien de règlement.
2. Avec `transfer`, complétez `Relay signed transfer` : `Payer address`, `Recipient address`, `Amount in minor units`, `Payer-signed transaction`. La signature doit lier chaîne réelle, registre, méthode, destinataire et montant. Vérifiez puis confirmez. Vérifiez débit/crédit confirmés et offre inchangée. Le dépassement d'une limite peut aller à la destination enregistrée ; contrôlez tous les soldes affectés.
3. Avec `waterfall`, saisissez `Wallet to sweep` sous `Execute waterfall`, vérifiez et confirmez. Vérifiez route liée admissible et conservation agrégée. Lien/capacité invalide : refus sans mouvement partiel.
4. Avec `conditional_payments`, obtenez d'abord l'autorisation de dépense du payeur pour ConditionalPayments via SDK/client. Le tableau de bord ne crée pas cette approbation. Choisissez un nouvel identifiant d’opération (UUID) dans le client du payeur avant de signer ; obtenez la transaction de création signée liée à ce même UUID et aux champs exacts du paiement.
5. Complétez `Create conditional payment` : `Payer address`, `Payee address`, `Amount in minor units`, `Condition type`, `Condition data hash (bytes32)`, `Expiry (future Unix seconds)`, `Arbiter address` facultatif, `Operation ID (UUID used when signing)` et `Payer-signed transaction`. Saisissez exactement l’UUID déjà lié par la signature du payeur ; un autre identifiant d’opération invalide la demande. Conditions : `DELIVERY`, `TIME_LOCK`, `MILESTONE`, `ORACLE`, `MULTI_SIG` ; choisissez celle prise en charge par votre procédure approuvée. Vérifiez, confirmez, conservez ID retourné et récépissé.
6. Avec `read`, entrez `Conditional payment ID`, puis `Inspect payment` pour payeur, bénéficiaire, montant et cycle de vie. Confirmation de livraison, libération, annulation/remboursement, litige et résolution continuent via [SDK/API](../../../sdk/README.md) avec les acteurs signés requis. Vérifiez garde/paiement final et refus des doublons/transitions non autorisées. Cet ID n'est pas un ID de séquestre juridique.
7. Pour réessayer la même écriture, conservez même contenu et clé d'idempotence. Pour une création conditionnelle, réutilisez le même UUID signé et les mêmes champs ; un nouveau paiement exige un nouvel UUID et une nouvelle signature autorisée. Après livraison incertaine, vérifiez récépissé/état avant une autre opération. L'état anti-rejeu/idempotence est borné et local au processus, sans garantie après redémarrage ou entre répliques.

![Recherche bancaire, transfert signé, waterfall et création conditionnelle](../../images/workflows/bank-operations.png)

Formulaires selon permissions ; recherches conservées en lecture seule. Le tableau de bord relaie l'autorisation sans signer pour le payeur. Voir [guide API](../../../api/README.md) et [procédure exécutable](../../mvp-demo-checklist.md).

## Erreurs et vérification de fin

En cas d'échec, conservez erreur non sensible et ID de corrélation, vérifiez passerelle/chaîne et contactez l'opérateur. L'authentification exige des justificatifs actifs ; l'autorisation exige rôle, permission et niveau de clé approuvés. Attendez la fenêtre en cas de limitation de débit, sans désactiver le contrôle. Corrigez les entrées invalides. Ni clic, ni proposition, ni panneau indisponible ne prouve un succès.

Pour terminer, vérifiez récépissé, soldes/offre ou état du dossier/contrôle, et audit disponible. Déconnectez-vous et conservez les dossiers à l'endroit approuvé. L’[acceptation des espaces par rôle](../../dashboard-rbac-acceptance.md), les [exigences MVP](../../mvp-requirements.md), [cas d'acceptation](../../mvp-acceptance.md) et [preuves actuelles](../../modular-cutover-evidence-2026-12-27.md) définissent le comportement testé. Signature de production, durabilité distribuée, point d'entrée institutionnel et assurance indépendante nécessitent une qualification supplémentaire.
