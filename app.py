from flask import Flask, render_template, request, jsonify
import pyodbc
from datetime import datetime

app = Flask(__name__)

# Configurazione stringa di connessione SQL Server
CONN_STR = (
    r'DRIVER={ODBC Driver 17 for SQL Server};'
    r'SERVER=.\SQLEXPRESS;'
    r'DATABASE=FantaTelBoa;'
    r'Trusted_Connection=yes;'
    r'TrustServerCertificate=yes;'
)

def get_db_connection():
    return pyodbc.connect(CONN_STR)

def dict_factory(cursor, row):
    """Trasforma le righe del database in dizionari Python (chiave: valore)"""
    colonne = [col[0] for col in cursor.description]
    return dict(zip(colonne, row))


# â”€â”€ 1. ROTTE PRINCIPALES (INTERFACCIA) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

def render_page(template, page, title=None, auth_required=False):
    return render_template(template, page=page, title=title, auth_required=auth_required)

@app.route('/')
def home():
    return render_page('home.html', 'home', 'Fanta Teleboario')

@app.route('/accesso')
def registrazione():
    return render_page('registrazione.html', 'registrazione', 'Accesso - Fanta Teleboario')

@app.route('/la-mia-squadra')
def miasquadra():
    return render_page('miasquadra.html', 'miasquadra', 'La Mia Squadra - Fanta Teleboario', True)

@app.route('/storico-formazioni')
def storicoformazioni():
    return render_page('storico_formazioni.html', 'storicoformazioni', 'Storico Formazioni - Fanta Teleboario', True)

@app.route('/classifica')
def classifica():
    return render_page('classifica.html', 'classifica', 'Classifica - Fanta Teleboario')

@app.route('/giocatori')
def giocatori():
    return render_page('giocatori.html', 'giocatori', 'Giocatori - Fanta Teleboario')

@app.route('/redazione')
def redazione():
    return render_page('redazione.html', 'redazione', 'Redazione - Fanta Teleboario', True)


# â”€â”€ 2. GESTIONE UTENTI (REGISTRAZIONE E LOGIN) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/registrazione', methods=['POST'])
def registra_utente():
    dati = request.json
    conn = get_db_connection()
    cursor = conn.cursor()
    squadra = (dati.get('squadra') or '').strip()

    cursor.execute("SELECT COUNT(*) FROM Utenti WHERE LOWER(nome_squadra) = LOWER(?)", (squadra,))
    if cursor.fetchone()[0] > 0:
        conn.close()
        return jsonify({"status": "error", "message": "Nome squadra giÃ  in uso. Scegline un altro."}), 400
    
    query = """
        INSERT INTO Utenti (nome, cognome, nickname, email, password_hash, telefono, comune, nome_squadra, ruolo_utente)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'UTENTE')
    """
    try:
        cursor.execute(query, (
            dati.get('nome'), dati.get('cognome'), dati.get('nickname'),
            dati.get('email'), dati.get('password'), dati.get('telefono'),
            dati.get('comune'), squadra
        ))
        conn.commit()
        return jsonify({"status": "success", "message": "Utente registrato con successo!"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400
    finally:
        conn.close()

@app.route('/api/login', methods=['POST'])
def login_utente():
    dati = request.json
    username = dati.get('username')
    password = dati.get('password')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT id_utente, nickname, nome_squadra, ruolo_utente FROM Utenti WHERE (email = ? OR nickname = ?) AND password_hash = ?"
    cursor.execute(query, (username, username, password))
    utente = cursor.fetchone()
    conn.close()
    
    if utente:
        return jsonify({
            "status": "success",
            "utente": {"id": utente[0], "nickname": utente[1], "squadra": utente[2], "ruolo": utente[3]}
        })
    return jsonify({"status": "error", "message": "Credenziali errate."}), 401


# â”€â”€ 3. ANAGRAFICA CALCIATORI (CON CALCOLO MEDIA RENDIMENTO) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/calciatori', methods=['GET'])
def get_calciatori():
    """Recupera la lista dei calciatori includendo la fanta-media calcolata dai voti reali"""
    ordinamento = request.args.get('sort', 'alfabetico') # Recupera il parametro di ordinamento
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Query avanzata che calcola la media dei fanta-voti aggregando la tabella VotiEventi
    query = """
        SELECT C.id_calciatore, C.nome, C.ruolo, C.squadra_reale,
               COALESCE(AVG(CAST(V.fanta_voto AS FLOAT)), 0) AS fanta_media,
               COUNT(V.id_voto) AS partite_giocate
        FROM Calciatori C
        LEFT JOIN VotiEventi V ON C.id_calciatore = V.id_calciatore
        GROUP BY C.id_calciatore, C.nome, C.ruolo, C.squadra_reale
    """
    
    # Applica l'ordinamento richiesto direttamente a livello di database SQL
    if ordinamento == 'media-desc':
        query += " ORDER BY fanta_media DESC, C.nome ASC"
    elif ordinamento == 'media-asc':
        query += " ORDER BY fanta_media ASC, C.nome ASC"
    else:
        query += " ORDER BY C.nome ASC"
        
    cursor.execute(query)
    calciatori = [dict_factory(cursor, riga) for riga in cursor.fetchall()]
    conn.close()
    return jsonify(calciatori)


# â”€â”€ 4. GESTIONE GIORNATE / TURNI â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/giornata-attuale', methods=['GET'])
def get_giornata_attuale():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT TOP 1 id_giornata, numero_giornata, stato FROM Giornate ORDER BY id_giornata DESC")
    giornata = cursor.fetchone()
    conn.close()
    if giornata:
        return jsonify({"id": giornata[0], "numero": giornata[1], "stato": giornata[2]})
    return jsonify({"id": 1, "numero": 1, "stato": "ATTIVA"})

@app.route('/api/admin/cambia-stato-giornata', methods=['POST'])
def cambia_stato_giornata():
    dati = request.json
    id_giornata = dati.get('id_giornata')
    nuovo_stato = dati.get('stato') # 'ATTIVA' (Aperta) o 'BLOCCATA' (Chiusa)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE Giornate SET stato = ? WHERE id_giornata = ?", (nuovo_stato, id_giornata))
    conn.commit()
    conn.close()
    return jsonify({"status": "success", "message": f"Stato giornata modificato in {nuovo_stato}."})

@app.route('/api/admin/prossima-giornata', methods=['POST'])
def prossima_giornata():
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT TOP 1 numero_giornata FROM Giornate ORDER BY id_giornata DESC")
        ultima = cursor.fetchone()
        prossimo_num = (ultima[0] + 1) if ultima else 1
        
        # Archivia le vecchie e inserisce la nuova giornata
        cursor.execute("UPDATE Giornate SET stato = 'ARCHIVIATA' WHERE stato = 'BLOCCATA' OR stato = 'ATTIVA'")
        cursor.execute("INSERT INTO Giornate (numero_giornata, stato) VALUES (?, 'ATTIVA')", (prossimo_num,))
        conn.commit()
        return jsonify({"status": "success", "message": f"Creata giornata numero {prossimo_num}."})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
    finally:
        conn.close()


# â”€â”€ 5. SCHIERAMENTO FORMAZIONE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/salva-formazione', methods=['POST'])
def salva_formazione():
    dati = request.json
    id_utente = dati.get('id_utente')
    calciatori = dati.get('calciatori') # Array di 4 ID [P, D, C, A]
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT TOP 1 id_giornata, stato FROM Giornate WHERE stato = 'ATTIVA'")
    giornata = cursor.fetchone()
    
    if not giornata:
        conn.close()
        return jsonify({"status": "error", "message": "Il mercato o le iscrizioni sono chiuse per questo turno."}), 400
        
    id_giornata = giornata[0]
    
    try:
        cursor.execute("DELETE FROM FormazioniSchierate WHERE id_utente = ? AND id_giornata = ?", (id_utente, id_giornata))
        for id_calc in calciatori:
            if id_calc:
                cursor.execute("""
                    INSERT INTO FormazioniSchierate (id_utente, id_giornata, id_calciatore, data_inserimento)
                    VALUES (?, ?, ?, ?)
                """, (id_utente, id_giornata, id_calc, datetime.now()))
        conn.commit()
        return jsonify({"status": "success", "message": "Formazione salvata con successo!"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/mia-formazione', methods=['GET'])
def get_mia_formazione():
    id_utente = request.args.get('id_utente')
    conn = get_db_connection()
    cursor = conn.cursor()
    query = """
        SELECT C.id_calciatore, C.nome, C.ruolo, C.squadra_reale, G.numero_giornata
        FROM FormazioniSchierate F
        JOIN Calciatori C ON F.id_calciatore = C.id_calciatore
        JOIN Giornate G ON F.id_giornata = G.id_giornata
        WHERE F.id_utente = ? AND G.id_giornata = (SELECT TOP 1 id_giornata FROM Giornate WHERE stato = 'ATTIVA')
    """
    cursor.execute(query, (id_utente,))
    calciatori = [dict_factory(cursor, riga) for riga in cursor.fetchall()]
    conn.close()
    return jsonify(calciatori)


# â”€â”€ 6. CLASSIFICHE E INSERIMENTO VOTI â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/classifica', methods=['GET'])
def get_classifica():
    conn = get_db_connection()
    cursor = conn.cursor()
    query = """
        SELECT U.nickname, U.nome_squadra, COALESCE(SUM(P.punti_totali), 0) AS punteggio_totale
        FROM Utenti U
        LEFT JOIN PunteggiGiocatori P ON U.id_utente = P.id_utente
        GROUP BY U.nickname, U.nome_squadra
        ORDER BY punteggio_totale DESC
    """
    cursor.execute(query)
    classifica = [dict_factory(cursor, riga) for riga in cursor.fetchall()]
    conn.close()
    return jsonify(classifica)

@app.route('/api/admin/salva-risultati', methods=['POST'])
def salva_risultati():
    dati = request.json
    id_calciatore = dati.get('id_calciatore')
    id_giornata = dati.get('id_giornata')
    voto = dati.get('voto')
    fanta_voto = dati.get('fanta_voto')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO VotiEventi (id_calciatore, id_giornata, voto_pagella, fanta_voto)
            VALUES (?, ?, ?, ?)
        """, (id_calciatore, id_giornata, voto, fanta_voto))
        conn.commit()
        return jsonify({"status": "success", "message": "Voto salvato con successo."})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
    finally:
        conn.close()


# â”€â”€ 7. ACCESSO AMMINISTRATORE E AZZERAMENTO FINE STAGIONE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@app.route('/api/admin/termina-stagione', methods=['POST'])
def termina_stagione():
    """Svuota i dati transazionali (voti, punteggi, formazioni) e ricomincia dalla giornata 1"""
    dati = request.json
    conferma = dati.get('conferma_totale')
    
    if conferma != True:
        return jsonify({"status": "error", "message": "Azione non confermata esplicitamente."}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # 1. Elimina i record dei punteggi calcolati e delle rose inviate dagli utenti
        cursor.execute("DELETE FROM PunteggiGiocatori")
        cursor.execute("DELETE FROM FormazioniSchierate")
        
        # 2. Elimina i dettagli dei fanta-voti storici della stagione passata
        cursor.execute("DELETE FROM VotiEventi")
        
        # 3. Azzera il calendario ripartendo unicamente dal turno 1
        cursor.execute("DELETE FROM Giornate")
        cursor.execute("INSERT INTO Giornate (numero_giornata, stato) VALUES (1, 'ATTIVA')")
        
        conn.commit()
        return jsonify({"status": "success", "message": "Stagione terminata! Tutti i punteggi storici sono stati azzerati. Il campionato riparte dal Turno 1."})
    except Exception as e:
        conn.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500
    finally:
        conn.close()

if __name__ == '__main__':
    app.run(debug=True, port=5000)

