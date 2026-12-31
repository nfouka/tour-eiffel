# Tour Eiffel 3D

**Voir : https://nfouka.github.io/tour-eiffel/**

La tour Eiffel et ses alentours au coucher du soleil, à l'échelle réelle, dans le navigateur (Three.js). Tout est généré par le code, sans modèle ni image externe.

- **Orchestrateur** : Claude Code, avec Opus
- **Développeur** : [NemoChonk-Nano-95B-A7B](https://huggingface.co/ISTA-DASLab/NemoChonk-Nano-95B-A7B-Preview-GSQ-RCO-GGUF), un SLM, sur notre propre serveur
- **Renfort** : Claude, avec Opus (décors) et Sonnet (corrections et fluidité)

## En toute transparence

Un premier essai a échoué le 30 décembre 2026 : DeepSeek-V4-Flash, par l'API Albert, a travaillé environ une heure sans terminer la première étape. Il répétait des tests qui se bloquaient. Le projet est reparti de zéro le 31 décembre avec un SLM local, NemoChonk. C'est le résultat d'un seul essai, pas un jugement général sur ce modèle ni sur Albert.

Le 31 décembre au matin, la livraison était prévue à 10 h. Pour finir à temps, l'équipe a été renforcée : NemoChonk a écrit le moteur, la lumière, les déplacements, la structure de la tour et le premier étage. Claude Opus a écrit le deuxième étage, les ascenseurs, les escaliers, le parvis, le Champ-de-Mars, la Seine, le Trocadéro et la ville. Claude Sonnet a corrigé et accéléré l'ensemble.

## Se déplacer

ZQSD ou WASD pour marcher, la souris pour regarder, Maj pour courir, F pour voler, 0 à 3 pour aller au sol et aux étages.

Chaque envoi sur `main` met la page à jour.
