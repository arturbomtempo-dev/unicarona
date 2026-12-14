import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import { Text, View } from 'react-native';
import { colorScheme } from 'react-native-css-interop';
import {
    act,
    registerCSS,
    render,
    screen,
    setupAllComponents,
} from 'react-native-css-interop/test';
import tailwind from 'tailwindcss';

setupAllComponents();

const config = jest.requireActual('../../../tailwind.config.js');

async function compile(classes: string) {
    const input = fs.readFileSync(path.join(__dirname, '../../../global.css'), 'utf8');
    const result = await postcss([tailwind({ ...config, content: [{ raw: classes }] })]).process(
        input,
        {
            from: undefined,
        }
    );
    return `@cssInterop set darkMode class dark;\n${result.css}`;
}

const style = (id: string) => screen.getByTestId(id).props.style;

describe('tokens in the NativeWind native runtime', () => {
    beforeEach(async () => {
        const css = await compile(
            'bg-background bg-card bg-card/50 bg-primary/15 text-foreground text-2xs font-bold font-extrabold p-4 rounded-3xl h-control-lg'
        );
        registerCSS(css, { inlineRem: 16 } as never);
        await act(async () => {
            colorScheme.set('light');
        });
    });

    it('applies solid color, px measures and the design system radius', async () => {
        await render(<View testID="box" className="h-control-lg rounded-3xl bg-background p-4" />);
        expect(style('box')).toMatchObject({
            backgroundColor: 'rgba(249, 248, 253, 1)',
            padding: 16,
            borderRadius: 28,
            height: 48,
        });
    });

    it('keeps the built-in alpha of translucent tokens and accepts the opacity modifier', async () => {
        await render(
            <>
                <View testID="card" className="bg-card" />
                <View testID="card-50" className="bg-card/50" />
                <View testID="primary-15" className="bg-primary/15" />
            </>
        );
        expect(style('card').backgroundColor).toMatch(/^rgba\(255, 255, 255, 0\.74/);
        expect(style('card-50').backgroundColor).toBe('rgba(255, 255, 255, 0.5)');
        expect(style('primary-15').backgroundColor).toMatch(/^rgba\(124, 58, 237, 0\.15/);
    });

    it('picks the font family by weight and uses the design system text scale', async () => {
        await render(
            <>
                <Text testID="bold" className="text-2xs font-bold">
                    a
                </Text>
                <Text testID="extra" className="font-extrabold">
                    b
                </Text>
            </>
        );
        expect(style('bold')).toMatchObject({
            fontFamily: 'Manrope_700Bold',
            fontSize: 11,
            lineHeight: 16,
        });
        expect(style('extra')).toMatchObject({ fontFamily: 'Manrope_800ExtraBold' });
    });

    it('switches colors to the dark theme without reloading', async () => {
        const tree = (
            <>
                <View testID="background" className="bg-background" />
                <View testID="card" className="bg-card" />
                <Text testID="text" className="text-foreground">
                    x
                </Text>
            </>
        );
        await render(tree);
        expect(style('background').backgroundColor).toBe('rgba(249, 248, 253, 1)');

        await act(async () => {
            colorScheme.set('dark');
        });
        expect(style('background').backgroundColor).toBe('rgba(13, 12, 19, 1)');
        expect(style('card').backgroundColor).toMatch(/^rgba\(24, 21, 40, 0\.68/);
        expect(style('text').color).toBe('rgba(248, 246, 255, 1)');
    });
});
