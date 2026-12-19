## Talents cachés : ceux de classe se révèlent aux niveaux 2, 3 et 5 ;
## ceux des héros se révèlent à un moment clé de l’histoire (voir scripts/story/story.gd).
extends RefCounted

const LEVELS = [2, 3, 5]

const DATA = {
	# Guerrier
	"peau_fer": {"name": "Peau de fer", "desc": "−15 % de dégâts subis."},
	"second_souffle": {"name": "Second souffle", "desc": "Sous 30 % de vie, tu régénères 2 % par seconde."},
	"execution": {"name": "Exécution", "desc": "+50 % de dégâts sur les ennemis sous 25 % de vie."},
	# Mage
	"flux_arcanique": {"name": "Flux arcanique", "desc": "Compétence rechargée 25 % plus vite."},
	"brulure": {"name": "Brûlure", "desc": "Tes sorts enflamment les ennemis."},
	"bouclier_mana": {"name": "Bouclier de mana", "desc": "Le premier coup reçu toutes les 10 s est annulé."},
	# Archer
	"oeil_faucon": {"name": "Œil de faucon", "desc": "+15 % de coups critiques."},
	"fleches_percantes": {"name": "Flèches perçantes", "desc": "Tes flèches traversent les ennemis."},
	"pas_leger": {"name": "Pas léger", "desc": "+15 % de vitesse de course."},
	# Voleur
	"coup_bas": {"name": "Coup bas", "desc": "Frapper de dos inflige ×3 au lieu de ×2."},
	"evasion": {"name": "Évasion", "desc": "Roulade rechargée 40 % plus vite."},
	"lames_poison": {"name": "Lames empoisonnées", "desc": "Tes coups empoisonnent."},
	# Paladin
	"aura_foi": {"name": "Aura de foi", "desc": "Régénère 1 % de vie par seconde."},
	"bouclier_sacre": {"name": "Bouclier sacré", "desc": "25 % de chances de bloquer un coup."},
	"chatiment": {"name": "Châtiment", "desc": "+30 % de dégâts contre les morts et les corrompus."},
	# Héros (talents de l’histoire)
	"rage_serment": {"name": "Rage du Serment", "desc": "Sous 30 % de vie, +40 % de dégâts. La culpabilité devient force."},
	"sang_corbeau": {"name": "Sang des Corbeau", "desc": "+30 % de dégâts contre les morts. Les pierres du fort te reconnaissent."},
	"sang_ombre": {"name": "Sang d’Ombre", "desc": "Dégâts des corrompus réduits de moitié. L’Ombre te nourrit la nuit."},
	"mains_ombre": {"name": "Mains d’ombre", "desc": "+5 à tous les jets de serrure et d’agilité."},
}
