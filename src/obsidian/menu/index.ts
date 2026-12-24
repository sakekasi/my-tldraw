import { MenuItem } from 'obsidian'
import { TLDRAW_ICON_NAME } from 'src/utils/constants'

export function pluginMenuLabel(
	menuItem: MenuItem,
	{
		title = 'My Tldraw',
	}: {
		title?: string
	} = {}
) {
	return menuItem.setIcon(TLDRAW_ICON_NAME).setIsLabel(true).setTitle(title)
}
