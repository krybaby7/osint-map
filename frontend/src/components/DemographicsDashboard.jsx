import React, { useState } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts';

const US_AGE_DATA = [
    { name: '0-14 Years', value: 18 },
    { name: '15-64 Years', value: 65 },
    { name: '65+ Years', value: 17 },
];

const US_ETHNIC_DATA = [
    { name: 'Non-Hispanic White', value: 57 },
    { name: 'Hispanic/Latino', value: 20 },
    { name: 'Black', value: 13 },
    { name: 'Asian', value: 6 },
    { name: 'Other', value: 4 },
];

const IRAN_AGE_DATA = [
    { name: '0-14 Years', value: 24.6 },
    { name: '15-64 Years', value: 68.9 },
    { name: '65+ Years', value: 6.5 },
];

const US_POPULATION_TREND = [
    { year: '2020', population: 331 },
    { year: '2022', population: 333 },
    { year: '2024', population: 335 },
    { year: '2026', population: 345 },
];

const IRAN_POPULATION_TREND = [
    { year: '2026', population: 93.2 },
    { year: '2032', population: 96.4 },
    { year: '2042', population: 100.2 },
    { year: '2052', population: 102.0 },
    { year: '2062', population: 100.3 },
    { year: '2072', population: 95.6 },
];

// Unified neutral color palettes
const CHART_COLORS = ['#8ca8c4', '#a3b899', '#d1bfae', '#bca3af', '#9cb1ba'];
const PIE_COLORS = ['#8ca8c4', '#a3b899', '#d1bfae'];

const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div style={{
                backgroundColor: '#121212ee', border: '1px solid #333', padding: '10px 14px',
                borderRadius: '6px', color: '#e0e0e0', fontSize: '11px', backdropFilter: 'blur(8px)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
            }}>
                <p style={{ margin: 0, fontWeight: 'bold', color: '#ffffff', marginBottom: '6px' }}>{label || payload[0].name}</p>
                {payload.map((p, i) => (
                    <div key={i} style={{ color: p.color || '#e0e0e0', marginTop: '3px' }}>
                        {p.name}: {p.value}{p.unit || ''}
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

const ConstraintCard = ({ title, items }) => (
    <div style={{
        background: '#1a1a1a', border: `1px solid #333`, borderRadius: '8px',
        padding: '20px', flex: 1, minWidth: '300px', display: 'flex', flexDirection: 'column',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
    }}>
        <div style={{ marginBottom: '16px', borderBottom: '1px solid #333', paddingBottom: '8px' }}>
            <h3 style={{ fontSize: '14px', margin: 0, fontWeight: 600, letterSpacing: '0.5px', color: '#e0e0e0' }}>{title}</h3>
        </div>
        <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: '#b0b0b0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {items.map((item, idx) => (
                <li key={idx} style={{ lineHeight: '1.5' }}>
                    <strong style={{ color: '#d0d0d0' }}>{item.title}:</strong> {item.desc}
                </li>
            ))}
        </ul>
    </div>
);

const ChartContainer = ({ title, subtitle, children }) => (
    <div style={{
        background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px',
        padding: '20px', display: 'flex', flexDirection: 'column', flex: 1, minWidth: '300px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
    }}>
        <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '13px', margin: 0, fontWeight: 600, color: '#e0e0e0', letterSpacing: '0.5px' }}>{title}</h3>
            {subtitle && <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>{subtitle}</div>}
        </div>
        <div style={{ flex: 1, minHeight: '220px', width: '100%' }}>
            {children}
        </div>
    </div>
);

const FactionCard = ({ title, alignments }) => (
    <div style={{
        background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px',
        padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', width: '100%',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)', marginTop: '16px'
    }}>
        <div style={{ marginBottom: '24px', borderBottom: '1px solid #444', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '16px', margin: 0, fontWeight: 700, letterSpacing: '1px', color: '#ffffff' }}>{title}</h3>
            <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>Major domestic political groupings and their geopolitical stances</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            {alignments.map((faction, index) => (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#222', padding: '16px', borderRadius: '6px', borderLeft: `3px solid ${CHART_COLORS[index % CHART_COLORS.length]}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#e0e0e0' }}>{faction.name}</h4>
                        {faction.powerStatus && <span style={{ fontSize: '10px', padding: '2px 6px', background: '#333', borderRadius: '4px', color: '#aaa', fontWeight: 600 }}>{faction.powerStatus}</span>}
                    </div>
                    <div style={{ fontSize: '12px', color: '#a0a0a0', lineHeight: '1.5' }}>
                        {faction.description}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const SwotCard = ({ strengths, weaknesses, opportunities, risks }) => (
    <div style={{
        background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px',
        padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', width: '100%',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)', marginTop: '16px'
    }}>
        <div style={{ marginBottom: '24px', borderBottom: '1px solid #444', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '16px', margin: 0, fontWeight: 700, letterSpacing: '1px', color: '#ffffff' }}>GEOPOLITICAL VERDICT (SWOT)</h3>
            <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>Strategic positioning assessment</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a3b899' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: '#a3b899', borderRadius: '2px' }} />
                    <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>STRENGTHS</h4>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#d0d0d0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#bca3af' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: '#bca3af', borderRadius: '2px' }} />
                    <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>WEAKNESSES</h4>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#d0d0d0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {weaknesses.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#8ca8c4' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: '#8ca8c4', borderRadius: '2px' }} />
                    <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>OPPORTUNITIES</h4>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#d0d0d0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {opportunities.map((o, i) => <li key={i}>{o}</li>)}
                </ul>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#d1bfae' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: '#d1bfae', borderRadius: '2px' }} />
                    <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>RISKS</h4>
                </div>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#d0d0d0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {risks.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
            </div>
        </div>
    </div>
);

function TabButton({ country, activeTab, onSelect }) {
    return (
        <button
            onClick={() => onSelect(country)}
            style={{
                padding: '12px 24px',
                fontSize: '14px',
                fontWeight: activeTab === country ? 700 : 500,
                color: activeTab === country ? '#ffffff' : '#888888',
                backgroundColor: activeTab === country ? '#2a2a2a' : 'transparent',
                border: 'none',
                borderBottom: activeTab === country ? '2px solid #8ca8c4' : '2px solid transparent',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                letterSpacing: '1px'
            }}
        >
            {country}
        </button>
    );
}
export default function DemographicsDashboard() {
    const [activeTab, setActiveTab] = useState('USA');

    return (
        <div style={{
            flex: 1, overflowY: 'auto', backgroundColor: '#121212', color: '#e0e0e0',
            display: 'flex', flexDirection: 'column', fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>

            {/* Header and Tabs */}
            <div style={{
                position: 'sticky', top: 0, zIndex: 10, backgroundColor: '#121212dd',
                backdropFilter: 'blur(10px)', borderBottom: '1px solid #333', padding: '0 32px'
            }}>
                <div style={{ padding: '24px 0 16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <h1 style={{ fontSize: '20px', margin: 0, letterSpacing: '1px', fontWeight: 600 }}>GEOPOLITICAL CONSTRAINTS & DEMOGRAPHICS</h1>
                        <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>Objective analysis of internal systemic factors</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <TabButton country="USA" activeTab={activeTab} onSelect={setActiveTab} />
                        <TabButton country="IRAN" activeTab={activeTab} onSelect={setActiveTab} />
                    </div>
                </div>
            </div>

            <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '32px', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>

                {activeTab === 'USA' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', animation: 'fadeIn 0.3s ease-in' }}>
                        <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Total Population (2026 Est.)</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>349.0 Million</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Median Age</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>38.5 Years</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Working-Age Pop (15-64)</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>~65%</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Fertility Rate</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>1.62</div>
                            </div>
                        </div>

                        <FactionCard
                            title="DOMESTIC POLITICAL LANDSCAPE"
                            alignments={[
                                {
                                    name: "Democratic Party",
                                    powerStatus: "Current Opposition (Congress)",
                                    description: "Typically favors multilateral alliance structures and international institutions. The progressive wing advocates for reduced military interventionism, while the moderate wing maintains support for traditional global security commitments."
                                },
                                {
                                    name: "Republican Party",
                                    powerStatus: "Current Power (Exec/Congress)",
                                    description: "Aligned strongly with 'America First' doctrines. Favors bilateral over multilateral agreements, increased defense spending, and a more transactional approach to geopolitical alliances and trade."
                                },
                                {
                                    name: "Independent / Third Party Vectors",
                                    powerStatus: "Negligible Legislative Power",
                                    description: "While lacking federal legislative power, growing independent voting blocs increasingly force major parties to address domestic economic concerns over foreign policy engagements."
                                }
                            ]}
                        />

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
                            <ConstraintCard
                                title="POLITICAL & LEGISLATIVE CONSTRAINTS"
                                items={[
                                    { title: 'Outbound Investment Restrictions', desc: 'Legislation (e.g., COINS Act) expanding blocks on tech transfers (AI, semiconductors) to nations of concern.' },
                                    { title: 'National Defense Strategy Priorities', desc: 'Resource allocation prioritizing homeland defense and Pacific presence over expansive global deployments.' },
                                    { title: 'Domestic Deployments', desc: 'Use of National Guard for border and urban security operations, drawing resources from external initiatives.' }
                                ]}
                            />
                            <ConstraintCard
                                title="ECONOMIC BASE CONSTRAINTS"
                                items={[
                                    { title: 'National Debt Overhead', desc: 'Debt exceeding 130% of GDP limits long-term flexibility for large-scale defense industrial expansion.' },
                                    { title: 'Industrial Base Labor Shortages', desc: 'Low labor mobility constrains the ability to scale up strategic manufacturing quickly.' },
                                    { title: 'Tariff and Supply Chain Policies', desc: 'Protective tariffs on critical tech (chips, pharma) secure supply chains but elevate operational costs.' }
                                ]}
                            />
                            <ConstraintCard
                                title="SOCIAL & DEMOGRAPHIC CONSTRAINTS"
                                items={[
                                    { title: 'Aging Workforce', desc: 'Increasing median age impacts military recruitment targets and industrial labor pools.' },
                                    { title: 'Immigration Policy Impact', desc: 'Focus on enforcement limits labor inflows counteracting the aging workforce trends.' },
                                    { title: 'Resource Shifts', desc: 'Domestic imperatives (healthcare, urban stability) competing directly with geopolitical infrastructure investments.' }
                                ]}
                            />
                        </div>

                        <SwotCard
                            strengths={[
                                "Unmatched defense industrial baseline and technological innovation capacity.",
                                "Robust alliance network facilitating global burden-sharing strategies.",
                                "Geographic isolation providing inherent homeland security advantages."
                            ]}
                            weaknesses={[
                                "Severe political polarization obstructing long-term defense authorizations and budgeting.",
                                "High national debt overhang constraining rapid capital mobilization.",
                                "Aging workforce and immigration limits bottlenecking specialized labor."
                            ]}
                            opportunities={[
                                "Reshoring and 'friend-shoring' supply chains out of adversary spheres of influence.",
                                "Leveraging advanced AI and autonomous systems to mitigate troop deployment sizes.",
                                "Expanding energy independence to insulate the economy from global market shocks."
                            ]}
                            risks={[
                                "Simultaneous multi-theater conflicts over-stretching current force posture assumptions.",
                                "Institutional gridlock preventing timely response to rapidly emerging technological threats.",
                                "Erosion of the domestic social contract diminishing public support for international engagements."
                            ]}
                        />

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px' }}>
                            <ChartContainer title="POPULATION TRAJECTORY (MILLIONS)" subtitle="Historical and projected total population">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={US_POPULATION_TREND} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorUsPop" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor={CHART_COLORS[0]} stopOpacity={0.3} />
                                                <stop offset="95%" stopColor={CHART_COLORS[0]} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                                        <XAxis dataKey="year" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} domain={['dataMin - 5', 'dataMax + 5']} />
                                        <RechartsTooltip content={<CustomTooltip />} />
                                        <Area type="monotone" dataKey="population" name="Population" stroke={CHART_COLORS[0]} strokeWidth={2} fillOpacity={1} fill="url(#colorUsPop)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </ChartContainer>

                            <ChartContainer title="AGE DEMOGRAPHICS" subtitle="Proportional aging indicators">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={US_AGE_DATA} cx="50%" cy="50%" innerRadius={65} outerRadius={85} paddingAngle={2} dataKey="value" stroke="none">
                                            {US_AGE_DATA.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip content={<CustomTooltip />} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '16px', flexWrap: 'wrap' }}>
                                    {US_AGE_DATA.map((entry, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#a0a0a0' }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: PIE_COLORS[i] }} />
                                            {entry.name}: {entry.value}%
                                        </div>
                                    ))}
                                </div>
                            </ChartContainer>

                            <ChartContainer title="ETHNIC COMPOSITION" subtitle="Current demographic distribution">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={US_ETHNIC_DATA} margin={{ top: 10, right: 20, left: -10, bottom: 0 }} layout="vertical">
                                        <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                                        <XAxis type="number" stroke="#888" fontSize={11} tickLine={false} axisLine={false} hide />
                                        <YAxis dataKey="name" type="category" stroke="#a0a0a0" fontSize={11} tickLine={false} axisLine={false} width={110} />
                                        <RechartsTooltip content={<CustomTooltip />} />
                                        <Bar dataKey="value" name="Percentage (%)" radius={[0, 4, 4, 0]}>
                                            {US_ETHNIC_DATA.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </ChartContainer>
                        </div>
                    </div>
                )}

                {activeTab === 'IRAN' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', animation: 'fadeIn 0.3s ease-in' }}>
                        <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Total Population (2026 Est.)</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>93.2 Million</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Median Age</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>35.5 Years</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Working-Age Pop (15-64)</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>69%</div>
                            </div>
                            <div style={{ padding: '16px 24px', background: '#1a1a1a', borderRadius: '8px', border: '1px solid #333' }}>
                                <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase' }}>Fertility Rate</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: '#e0e0e0', marginTop: '4px' }}>1.70</div>
                            </div>
                        </div>

                        <FactionCard
                            title="INTERNAL POLITICAL FACTIONS"
                            alignments={[
                                {
                                    name: "Principlists (Hardliners)",
                                    powerStatus: "Dominant Institutional Control",
                                    description: "Controls the Guardian Council and key security apparatuses. Strictly adheres to revolutionary ideology, resists Western engagement, and prioritizes the expansion of the 'Axis of Resistance' network."
                                },
                                {
                                    name: "Pragmatists / Centrists",
                                    powerStatus: "Marginalized Influence",
                                    description: "Advocates for technocratic governance and economic survival. Supports limited tactical engagement with the West strictly to alleviate sanctions and prevent total economic collapse."
                                },
                                {
                                    name: "Reformists",
                                    powerStatus: "Severely Restricted",
                                    description: "Historically advocated for democratic reforms and civil society expansion within the republic framework. Currently systematically excluded from power via candidate disqualifications."
                                }
                            ]}
                        />

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
                            <ConstraintCard
                                title="GOVERNANCE & STRUCTURAL CONSTRAINTS"
                                items={[
                                    { title: 'Centralized Authority', desc: 'Theocratic governance structures limit policy adaptability and rapid reform implementation.' },
                                    { title: 'Geopolitical Isolation', desc: 'Extensive sanction regimes complicate foreign investment and technology transfers.' },
                                    { title: 'Proxy Commitments', desc: "Resource allocation towards regional alliances ('Axis of Resistance') competes with domestic development needs." }
                                ]}
                            />
                            <ConstraintCard
                                title="ECONOMIC VULNERABILITIES"
                                items={[
                                    { title: 'Energy Market Dependence', desc: 'Heavy structural reliance on oil exports, vulnerable to sanctions and shifting global markets.' },
                                    { title: 'Labor Market Mismatch', desc: 'Job creation significantly lags population growth within the working-age demographic (57.9M).' },
                                    { title: 'Brain Drain Deficit', desc: 'Consistent negative net migration (-68k/year) depletes skilled labor pools crucial for economic diversification.' }
                                ]}
                            />
                            <ConstraintCard
                                title="DEMOGRAPHIC & SOCIAL CONSTRAINTS"
                                items={[
                                    { title: 'Shifting Age Structure', desc: 'Transition from youth bulge to aging population; elderly cohort projected to strain pension and healthcare systems.' },
                                    { title: 'Urbanization Pressures', desc: 'High concentration in urban centers exacerbates infrastructure strains, housing costs, and water scarcity.' },
                                    { title: 'Fertility Decline', desc: 'Drop in fertility rates (below replacement level 2.1) signals long-term workforce contraction and population decline post-2050.' }
                                ]}
                            />
                        </div>

                        <SwotCard
                            strengths={[
                                "Centralized command structure allowing for rapid policy shifts unchecked by public referendums.",
                                "Strategic geopolitical location commanding the Strait of Hormuz.",
                                "Extensive and deeply entrenched network of regional asymmetric proxy forces."
                            ]}
                            weaknesses={[
                                "Monolithic reliance on hydrocarbon exports rendering the economy vulnerable to global pricing and sanctions.",
                                "Severe brain drain depleting the country of critical intellectual and technical capital.",
                                "Acute popular dissatisfaction over economic stagnation and social restrictions."
                            ]}
                            opportunities={[
                                "Integration into emerging non-Western economic blocs (e.g., BRICS+) bypassing dollar-centric systems.",
                                "Exploiting regional instability to project influence through irregular warfare networks.",
                                "Nuclear program leverage facilitating diplomatic concessions or deterrent ambiguity."
                            ]}
                            risks={[
                                "Systemic fracturing triggered by succession uncertainty or mass mobilization against the state.",
                                "Hyperinflation and fiscal collapse leading to the state's inability to fund domestic security apparatuses.",
                                "Direct kinetic confrontation with technologically superior regional or global adversaries."
                            ]}
                        />

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px' }}>
                            <ChartContainer title="LONG-TERM POPULATION TRAJECTORY" subtitle="Projections showing peak and subsequent decline (Millions)">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={IRAN_POPULATION_TREND} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                                        <XAxis dataKey="year" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} domain={[90, 105]} />
                                        <RechartsTooltip content={<CustomTooltip />} />
                                        <Line type="monotone" dataKey="population" name="Population" stroke={CHART_COLORS[1]} strokeWidth={2} dot={{ r: 3, fill: '#1a1a1a', strokeWidth: 2 }} activeDot={{ r: 5 }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </ChartContainer>

                            <ChartContainer title="AGE DEMOGRAPHICS" subtitle="Maturing youth cohort dynamics">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={IRAN_AGE_DATA} cx="50%" cy="50%" innerRadius={65} outerRadius={85} paddingAngle={2} dataKey="value" stroke="none">
                                            {IRAN_AGE_DATA.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip content={<CustomTooltip />} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '16px', flexWrap: 'wrap' }}>
                                    {IRAN_AGE_DATA.map((entry, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#a0a0a0' }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: PIE_COLORS[i] }} />
                                            {entry.name}: {entry.value}%
                                        </div>
                                    ))}
                                </div>
                            </ChartContainer>

                            <ChartContainer title="STRUCTURAL DEPENDENCY SHIFT" subtitle="Historical vs. Current (% of total)">
                                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '10px 0' }}>
                                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            <div style={{ width: '40px', fontSize: '12px', color: '#888', fontWeight: 600 }}>1976</div>
                                            <div style={{ flex: 1, height: '28px', display: 'flex', borderRadius: '4px', overflow: 'hidden' }}>
                                                <div style={{ width: '44.5%', backgroundColor: CHART_COLORS[0], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#1a1a1a', fontWeight: 600 }}>44.5%</div>
                                                <div style={{ width: '52.0%', backgroundColor: CHART_COLORS[1], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#1a1a1a', fontWeight: 600 }}>52%</div>
                                                <div style={{ width: '3.5%', backgroundColor: CHART_COLORS[2], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', color: '#1a1a1a', fontWeight: 600 }}>3.5%</div>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            <div style={{ width: '40px', fontSize: '12px', color: '#888', fontWeight: 600 }}>2020s</div>
                                            <div style={{ flex: 1, height: '28px', display: 'flex', borderRadius: '4px', overflow: 'hidden' }}>
                                                <div style={{ width: '24.0%', backgroundColor: CHART_COLORS[0], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#1a1a1a', fontWeight: 600 }}>24%</div>
                                                <div style={{ width: '69.9%', backgroundColor: CHART_COLORS[1], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#1a1a1a', fontWeight: 600 }}>69.9%</div>
                                                <div style={{ width: '6.1%', backgroundColor: CHART_COLORS[2], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#1a1a1a', fontWeight: 600 }}>6.1%</div>
                                            </div>
                                        </div>

                                        <div style={{ flex: 1 }}></div>

                                        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#a0a0a0' }}>
                                                <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: CHART_COLORS[0] }} />
                                                Youth (0-14)
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#a0a0a0' }}>
                                                <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: CHART_COLORS[1] }} />
                                                Working (15-64)
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#a0a0a0' }}>
                                                <div style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: CHART_COLORS[2] }} />
                                                Elderly (65+)
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </ChartContainer>
                        </div>
                    </div>
                )}

            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}} />
        </div>
    );
}

