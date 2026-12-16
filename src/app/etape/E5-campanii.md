# E5: campanii de e-mail către contacte

Cerut de Iustin pe 16 decembrie 2026. Decizii luate: ciorna o scrie Claude prin cheie API; campaniile le scrie și le trimite doar
Vicepreședintele Marketing; președintele vede campaniile și rezultatele; destinatarii se aleg doar pe trepte, fără listă nominală.

## Etapa 1 (construită)

Indicații pentru asistent, ciornă, rescriere după observații, corectare de mână, buton opțional cu link, salvare, e-mail de test pe adresa autorului.

## Etapa 2 (urmează, cu aprobare)

- Alegerea destinatarilor: una sau mai multe trepte (Fierbinte, Cald, Călduț, Rece), cu numărul exact afișat înainte de trimitere.
- Primesc e-mail doar persoanele cu acord de comunicare și nedezabonate; fiecare e-mail are linkul propriu de dezabonare.
- Trimiterea reală stă în spatele unei setări D1 (lipsă = oprit), ca la celelalte e-mailuri din `worker/invitatii.js`.
  Se pornește doar după ce politica de confidențialitate menționează urmărirea, validată de jurist.
- O campanie trimisă nu mai poate fi modificată (`status`), iar trimiterea intră în jurnal.

## Etapa 3 (urmează, cu aprobare)

- Linkuri personale prin site (redirecționare care notează persoana și campania), butonul „Am văzut emailul”, imagine de deschidere.
- Rezultate pe campanie: trimise, deschise, apăsate, „Am văzut emailul”, dezabonări.
- Treptele se actualizează din aceste semnale (apăsare sau deschidere: Călduț).
