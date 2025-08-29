import React, { useEffect, useRef, useState } from "react";
import * as XLSX from 'xlsx';
import {
    COLUMN_WIDTHS,
    FIELD_LABELS,
    INPUT_MAX_ROWS,
    INPUT_MIN_ROWS,
    TABLE_MAX_WIDTH,
    TOAST_AUTOHIDE_MS,
    TOAST_CONTAINER_BOTTOM_PX,
    TOAST_CONTAINER_GAP_PX,
    TOAST_CONTAINER_RIGHT_PX,
    TOAST_WIDTH_PX,
    URL_REGEX,
} from "./constants";
import {
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Paper, IconButton, TextField, Button, Typography, Snackbar, Alert, Box
} from "@mui/material";
import { Delete as DeleteIcon } from "@mui/icons-material";
import { submitTeams, TeamRowPayload } from "../../../services/teamTableService";

type RowData = {
    id: number;
    teamName: string;
    rov: string;
    release: string;
    task: string;
};

type FieldKey = keyof Omit<RowData, "id">;

// ===== Статические константы =====

// Приблизительная проверка URL по регулярному выражению (быстрый фильтр)
const isLikelyUrl = (str: string): boolean => URL_REGEX.test(str.trim());

// Строгая проверка через класс URL с поддержкой отсутствующего протокола
const isHttpUrl = (str: string): boolean => {
    const value = str.trim();
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
};

const validateField = (field: FieldKey, value: string): string | undefined => {
    switch (field) {
        case "teamName":
            return value.trim() === "" ? "Название команды обязательно" : undefined;
        case "rov":
        case "release":
        case "task":
            if (!value.trim()) return "Хотя бы одна ссылка обязательна";
            const parts = value
                .split(/\s+/) // пробелы, переносы строк, табы
                .map((s) => s.trim())
                .filter((s) => s.length > 0);
            if (parts.length === 0) return "Хотя бы одна ссылка обязательна";
            for (const part of parts) {
                // Сначала быстрый фильтр по regex, затем строгая проверка через URL
                if (!isLikelyUrl(part) || !isHttpUrl(part)) {
                    return "Неверная ссылка";
                }
            }
            return undefined;
        default:
            return undefined;
    }
};

const TableComponent: React.FC = () => {
    const [rows, setRows] = useState<RowData[]>([]);
    const [toasts, setToasts] = useState<Array<{ id: number; message: string; open: boolean; severity?: 'success' | 'warning' | 'error' }>>([]);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleAddRow = () => {
        setRows([
            ...rows,
            { id: Date.now(), teamName: "", rov: "", release: "", task: "" }
        ]);
    };

    const handleDeleteRow = (id: number) => {
        setRows(rows.filter((row) => row.id !== id));
    };

    const handleChange = (id: number, field: FieldKey, value: string) => {
        setRows((prev) =>
            prev.map((row) =>
                row.id === id ? { ...row, [field]: value } : row
            )
        );
    };

    const handleBlur = (id: number, field: FieldKey, value: string) => {
        const error = validateField(field, value);
        if (error) {
            const rowIndex = rows.findIndex((r) => r.id === id);
            const rowNumber = rowIndex >= 0 ? rowIndex + 1 : undefined;
            const label = FIELD_LABELS[field] || field;
            const message = `${rowNumber !== undefined ? `Строка ${rowNumber}. ` : ""}${label}: ${error}`;
            const toastId = Date.now() + Math.floor(Math.random() * 1000);
            setToasts((prev) => [...prev, { id: toastId, message, open: true }]);
        }
    };

    const handleSubmit = async () => {
        // Полная валидация всех строк
        const errors: string[] = [];
        if (rows.length == 0){
            errors.push(`В таблице нет строк для отправки`)
        }
        else{
            rows.forEach((row, index) => {
                (Object.keys(row) as Array<keyof RowData>).forEach((key) => {
                    if (key === "id") return;
                    const field = key as FieldKey;
                    const value = row[field] as string;
                    const err = validateField(field, value);
                    if (err) {
                        const label = FIELD_LABELS[field] || field;
                        errors.push(`Строка ${index + 1}. ${label}: ${err}`);
                    }
                });
            });
        }
        
        if (errors.length > 0) {
            // Показать все ошибки как тосты
            setToasts((prev) => [
                ...prev,
                ...errors.map((message) => ({ id: Date.now() + Math.floor(Math.random() * 100000), message, open: true })),
            ]);
            return;
        }

        const payload: TeamRowPayload[] = rows.map(({ id: _id, ...rest }) => rest);
        try {
            await submitTeams(payload);
            const okId = Date.now() + Math.floor(Math.random() * 1000);
            setToasts((prev) => [...prev, { id: okId, message: "Отправлено успешно", open: true }]);
        } catch (e: any) {
            const errId = Date.now() + Math.floor(Math.random() * 1000);
            setToasts((prev) => [...prev, { id: errId, message: e?.message || "Ошибка отправки", open: true }]);
        }
    };

    const handleCloseSnackbar = (_event?: unknown, reason?: string, idToClose?: number) => {
        if (reason === "clickaway") return; // игнорируем случайные клики
        if (idToClose !== undefined) {
            setToasts((prev) => prev.map((t) => (t.id === idToClose ? { ...t, open: false } : t)));
        }
    };

    const handleExitedSnackbar = (idToRemove: number) => {
        setToasts((prev) => prev.filter((t) => t.id !== idToRemove));
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const addToast = (message: string, severity: 'success' | 'warning' | 'error' = 'error') => {
        const id = Date.now() + Math.floor(Math.random() * 100000);
        setToasts((prev) => [...prev, { id, message, open: true, severity }]);
    };

    const parseCsv = (text: string): string[][] => {
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length === 0) return [];
        const delimiter = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
        return lines.map((line) => line.split(delimiter).map((c) => c.trim()));
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            let rowsMatrix: string[][] = [];
            if (/\.xlsx?$/.test(file.name.toLowerCase())) {
                const buf = await file.arrayBuffer();
                const wb = XLSX.read(buf, { type: 'array' });
                const sheetName = wb.SheetNames[0];
                const ws = wb.Sheets[sheetName];
                const data: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
                rowsMatrix = (data as any[][]).map((r) => r.map((c) => (c == null ? "" : String(c))));
            } else if (/\.(csv|txt)$/i.test(file.name)) {
                const text = await file.text();
                rowsMatrix = parseCsv(text);
            } else {
                addToast("Поддерживаются файлы .xlsx, .xls, .csv, .txt");
                return;
            }

            if (rowsMatrix.length <= 1) {
                addToast("Файл не содержит данных или только заголовки");
                return;
            }

            // Skip header row
            const [, ...dataRows] = rowsMatrix;

            let imported = 0;
            let invalid = 0;
            const newRows: RowData[] = [];
            dataRows.forEach((cols, idx) => {
                if (!Array.isArray(cols) || cols.length !== 4) {
                    invalid += 1;
                    return;
                }
                const [teamName, rov, release, task] = cols;
                const candidate: Omit<RowData, 'id'> = {
                    teamName: String(teamName ?? "").trim(),
                    rov: String(rov ?? "").trim(),
                    release: String(release ?? "").trim(),
                    task: String(task ?? "").trim(),
                };
                newRows.push({ id: Date.now() + idx, ...candidate });
                imported += 1;
            });

            if (newRows.length) {
                setRows((prev) => [...prev, ...newRows]);
            }
            // Зеленый для успешного импорта, желтый если были пропуски
            if (invalid > 0) {
                addToast(`Импортировано строк: ${imported}, пропущено (!=4 колонок): ${invalid}`,'warning');
            } else {
                addToast(`Импортировано строк: ${imported}`,'success');
            }
        } catch (err: any) {
            addToast(`Ошибка импорта: ${err?.message || 'неизвестная ошибка'}`);
        } finally {
            // reset input so the same file can be selected again
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    return (
        <>
            <TableContainer component={Paper} sx={{ m: 2, maxWidth: TABLE_MAX_WIDTH, mx: "auto", scrollbarGutter: "stable" }}>
                <Typography variant="h6" sx={{ p: 2 }}>
                    Проверка релизов
                </Typography>
                <Table size="small" sx={{ tableLayout: 'fixed', width: '100%' }}>
                    <TableHead>
                        <TableRow>
                            <TableCell align="right" sx={{ width: COLUMN_WIDTHS.index }}>#</TableCell>
                            <TableCell sx={{ width: COLUMN_WIDTHS.teamName }}>Название команды</TableCell>
                            <TableCell sx={{ width: COLUMN_WIDTHS.rov }}>РоВ (ссылки)</TableCell>
                            <TableCell sx={{ width: COLUMN_WIDTHS.release }}>Релиз (ссылки)</TableCell>
                            <TableCell sx={{ width: COLUMN_WIDTHS.task }}>Задача на установку (ссылки)</TableCell>
                            <TableCell align="center" sx={{ width: COLUMN_WIDTHS.actions }}>Действия</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((row, index) => (
                            <TableRow key={row.id} sx={{ '& td': { verticalAlign: 'top' } }}>
                                <TableCell align="right">{index + 1}</TableCell>
                                {(["teamName", "rov", "release", "task"] as FieldKey[]).map((field) => (
                                    <TableCell key={field} sx={{ width: COLUMN_WIDTHS[field], p: 1 }}>
                                        <TextField
                                            value={row[field]}
                                            onChange={(e) => handleChange(row.id, field, e.target.value)}
                                            onBlur={(e) => handleBlur(row.id, field, e.target.value)}
                                            size="small"
                                            fullWidth
                                            multiline
                                            minRows={INPUT_MIN_ROWS}
                                            maxRows={INPUT_MAX_ROWS}
                                            inputProps={{ style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }}
                                            sx={{
                                                width: '100%',
                                                '& .MuiInputBase-root': { alignItems: 'start', height: '100%' },
                                                '& .MuiInputBase-inputMultiline': { height: '100% !important' },
                                                '& textarea': { height: '100% !important', overflow: 'auto' },
                                            }}
                                        />
                                    </TableCell>
                                ))}
                                <TableCell align="center">
                                    <IconButton onClick={() => handleDeleteRow(row.id)} color="error">
                                        <DeleteIcon />
                                    </IconButton>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 16 }}>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls,.csv,.txt"
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                    />
                    <Button onClick={handleImportClick} variant="outlined">Загрузить файл</Button>
                    <Button onClick={handleAddRow} variant="outlined">Добавить строку</Button>
                    <Button onClick={handleSubmit} variant="contained" color="primary">Отправить</Button>
                </div>
            </TableContainer>

            {/* Стек уведомлений снизу справа с динамическим сдвигом */}
            <div style={{ position: 'fixed', right: TOAST_CONTAINER_RIGHT_PX, bottom: TOAST_CONTAINER_BOTTOM_PX, zIndex: 1400, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: TOAST_CONTAINER_GAP_PX, pointerEvents: 'none' }}>
                {toasts.slice().reverse().map((t) => (
                    <Snackbar
                        key={t.id}
                        open={t.open}
                        autoHideDuration={TOAST_AUTOHIDE_MS}
                        onClose={(event, reason) => handleCloseSnackbar(event, reason, t.id)}
                        TransitionProps={{ onExited: () => handleExitedSnackbar(t.id) }}
                        // Размещаем внутри контейнера потоком
                        sx={{
                            position: 'static',
                            transform: 'none',
                            left: 'auto !important',
                            right: 'auto !important',
                            top: 'auto !important',
                            bottom: 'auto !important',
                            zIndex: (theme) => theme.zIndex.modal + 1,
                            width: TOAST_WIDTH_PX,
                            pointerEvents: 'auto',
                        }}
            >
                        <Alert
                            severity={t.severity || "error"}
                            onClose={(event) => handleCloseSnackbar(event, undefined, t.id)}
                            sx={{ width: '100%' }}
                        >
                            {t.message}
                        </Alert>
                    </Snackbar>
                ))}
            </div>
        </>
    );
};

export default TableComponent;