"use client";

import { useState } from "react";
import { sanitizeInteger, type CharacterField, type CharacterSheet, type CoinKey } from "../character";
import { CharacterField as Field } from "./CharacterField";
import styles from "../CharacterCard.module.css";

type Props = {
    character: CharacterSheet;
    onFieldChange: (field: CharacterField, value: string) => void;
    onCoinsChange: (key: CoinKey, value: string) => void;
    onCoinBalancesChange: (coins: CharacterSheet["coins"]) => void;
    onCurrencyRateChange: (key: keyof CharacterSheet["currencyRates"], value: string) => void;
};

const coinLabels: Record<CoinKey, { short: string; full: string }> = {
    copper: { short: "ММ", full: "Медь" },
    silver: { short: "СМ", full: "Серебро" },
    gold: { short: "ЗМ", full: "Золото" },
    platinum: { short: "ПМ", full: "Платина" },
};

const coinRates: Record<CoinKey, keyof CharacterSheet["currencyRates"] | null> = {
    copper: null,
    silver: "copperPerSilver",
    gold: "silverPerGold",
    platinum: "goldPerPlatinum",
};

function safeRate(value: string) {
    return Math.max(1, Number(value) || 1);
}

/** Currency, inventory, and proficiencies are grouped as belongings instead of character skills. */
export function CharacterGearTab({ character, onFieldChange, onCoinsChange, onCoinBalancesChange, onCurrencyRateChange }: Props) {
    const [spendAmount, setSpendAmount] = useState("1");
    const [spendCoin, setSpendCoin] = useState<CoinKey>("gold");
    const [spendError, setSpendError] = useState("");

    function spendCurrency() {
        const amount = Number(spendAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
            setSpendError("Укажите количество монет");
            return;
        }

        const copperPerUnit: Record<CoinKey, bigint> = {
            copper: BigInt(1),
            silver: BigInt(safeRate(character.currencyRates.copperPerSilver)),
            gold: BigInt(safeRate(character.currencyRates.copperPerSilver)) * BigInt(safeRate(character.currencyRates.silverPerGold)),
            platinum: BigInt(safeRate(character.currencyRates.copperPerSilver)) * BigInt(safeRate(character.currencyRates.silverPerGold)) * BigInt(safeRate(character.currencyRates.goldPerPlatinum)),
        };
        const balanceInCopper = (Object.keys(coinLabels) as CoinKey[]).reduce(
            (total, coin) => total + BigInt(character.coins[coin] || "0") * copperPerUnit[coin],
            BigInt(0),
        );
        let remainingCopper = balanceInCopper - BigInt(amount) * copperPerUnit[spendCoin];
        if (remainingCopper < BigInt(0)) {
            setSpendError("Недостаточно монет на балансе");
            return;
        }

        const next: Record<CoinKey, string> = { copper: "0", silver: "0", gold: "0", platinum: "0" };
        for (const coin of ["platinum", "gold", "silver", "copper"] as CoinKey[]) {
            next[coin] = String(remainingCopper / copperPerUnit[coin]);
            remainingCopper %= copperPerUnit[coin];
        }
        onCoinBalancesChange(next);
        setSpendError("");
    }

    return (
        <>
            <h3 className={styles.sectionTitle}>КОШЕЛЁК И СНАРЯЖЕНИЕ</h3>
            <section className={styles.currencyCard}>
                <div className={styles.subsectionHeading}><div><span>КОШЕЛЁК</span><h3>Баланс монет</h3></div></div>
                <div className={styles.coinGrid}>
                    {(Object.keys(coinLabels) as CoinKey[]).map((coin) => (
                        <Field key={coin} label={coinLabels[coin].full} value={character.coins[coin]} onChange={(value) => onCoinsChange(coin, sanitizeInteger(value, 0, 999_999_999))} numeric max={999_999_999} compact />
                    ))}
                </div>
                <details className={styles.rateDetails}>
                    <summary>Курс обмена</summary>
                    <div className={styles.rateGrid}>
                        {(Object.keys(coinLabels) as CoinKey[]).filter((coin) => coinRates[coin]).map((coin) => {
                            const rateKey = coinRates[coin];
                            if (!rateKey) return null;
                            const fromCoin = coin === "silver" ? "ММ" : coin === "gold" ? "СМ" : "ЗМ";
                            return <label className={styles.rateField} key={rateKey}><span>{fromCoin} → {coinLabels[coin].short}</span><input type="number" min="1" max="9999" step="1" value={character.currencyRates[rateKey]} onChange={(event) => onCurrencyRateChange(rateKey, sanitizeInteger(event.target.value, 1, 9999))} /></label>;
                        })}
                    </div>
                </details>
                <div className={styles.spendRow}>
                    <input aria-label="Количество списываемых монет" type="number" min="1" max="999999999" step="1" value={spendAmount} onChange={(event) => { setSpendAmount(sanitizeInteger(event.target.value, 0, 999_999_999)); setSpendError(""); }} />
                    <select aria-label="Номинал списываемых монет" value={spendCoin} onChange={(event) => setSpendCoin(event.target.value as CoinKey)}>
                        {(Object.keys(coinLabels) as CoinKey[]).map((coin) => <option key={coin} value={coin}>{coinLabels[coin].full}</option>)}
                    </select>
                    <button type="button" className={styles.secondaryButton} onClick={spendCurrency}>Списать</button>
                </div>
                {spendError && <p className={styles.formError} role="status">{spendError}</p>}
                <p className={`${styles.helperText} ui-hint`}>Сумма пересчитывается по заданному курсу в наибольшие возможные номиналы.</p>
            </section>

            <h3 className={styles.sectionTitle}>ВЛАДЕНИЯ И ЯЗЫКИ</h3>
            <Field label="Доспехи и оружие" value={character.armorWeapons} onChange={(value) => onFieldChange("armorWeapons", value)} multiline />
            <Field label="Инструменты и языки" value={character.toolsLanguages} onChange={(value) => onFieldChange("toolsLanguages", value)} multiline />

            <Field label="Инвентарь и предметы" value={character.equipment} onChange={(value) => onFieldChange("equipment", value)} multiline />
            <Field label="Примечания о валюте" value={character.currencyNotes} onChange={(value) => onFieldChange("currencyNotes", value)} multiline />
        </>
    );
}
